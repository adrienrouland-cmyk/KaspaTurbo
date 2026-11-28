mod live;
use argent::build_file;
use argent_runtime::{EntryCall, TxBuilder, TxContext, args, state};
use kaspa_consensus_core::{
    Hash,
    hashing::{
        sighash::{SigHashReusedValuesUnsync, calc_schnorr_signature_hash},
        sighash_type::SIG_HASH_ALL,
    },
    tx::{CovenantBinding, ScriptPublicKey, TransactionOutpoint},
};
use secp256k1::{Keypair, Message, Secp256k1};
use std::{error::Error, path::Path};

fn main() -> Result<(), Box<dyn Error>> {
    let project = Path::new(env!("CARGO_MANIFEST_DIR"));
    let artifact = build_file(project.join("research.ag"), project.join("target/research"))?;
    let builder = TxBuilder::new(&artifact)?;
    let arguments: Vec<_> = std::env::args().skip(1).collect();
    if let [op, wallet, password] = arguments.as_slice() {
        if op == "prepare" {
            return live::prepare(&builder, wallet, password);
        }
    }
    if !arguments.is_empty() {
        return Err("use prepare WALLET PASSWORD_FILE, or no arguments for VM checks".into());
    }
    let secp = Secp256k1::new();
    let key = Keypair::new(&secp, &mut secp256k1::rand::thread_rng());
    let owner = Keypair::new(&secp, &mut secp256k1::rand::thread_rng());
    let merchant = ScriptPublicKey::from_vec(0, vec![0x51]);
    let mut encoded = merchant.version().to_be_bytes().to_vec();
    encoded.extend_from_slice(merchant.script());
    let hash = blake2b_simd::Params::new().hash_length(32).hash(&encoded);
    let state = state! {agent:key.x_only_public_key().0.serialize().to_vec(),owner:owner.x_only_public_key().0.serialize().to_vec(),
    merchant_hash:hash.as_bytes().to_vec(),max_fee:100_000i64};
    let cov_id = Hash::from_bytes([0x42; 32]);
    let previous = TransactionOutpoint::new(Hash::from_bytes([0x11; 32]), 0);
    let value = 300_000_000;
    let build = |dest: ScriptPublicKey, change: u64| {
        let entry = EntryCall::new("purchase").args_with(|tx, i| {
            let digest = calc_schnorr_signature_hash(
                &tx.as_verifiable(),
                i,
                SIG_HASH_ALL,
                &SigHashReusedValuesUnsync::new(),
            );
            let mut signature = key
                .sign_schnorr(Message::from_digest(digest.as_bytes()))
                .as_ref()
                .to_vec();
            signature.push(SIG_HASH_ALL.to_u8());
            args![signature]
        });
        let utxo = builder.covenant_utxo("Budget", state.clone(), value, 0, false, Some(cov_id))?;
        let context = TxContext::new()
            .actor_input("Budget", state.clone(), entry, previous, utxo, 0)
            .output(dest, None, 20_000_000)
            .actor_output(
                "Budget",
                state.clone(),
                CovenantBinding::new(0, cov_id),
                change,
            );
        builder.build(&context)
    };
    let valid = build(merchant.clone(), 279_900_000)?;
    assert!(build(ScriptPublicKey::from_vec(0, vec![0x52]), 279_900_000).is_err());
    assert!(build(merchant, 279_899_999).is_err());
    println!(
        "Local VM accepted {} and rejected an unapproved destination and excessive fees.",
        valid.id()
    );
    Ok(())
}
