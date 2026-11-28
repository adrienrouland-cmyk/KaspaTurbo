use argent_runtime::{
    ArgValue, CovenantOutput, EntryCall, TxBuilder, TxContext, args,
    execute_transaction_with_covenants, state,
};
use kaspa_consensus_core::{
    config::params::TESTNET_PARAMS,
    hashing::{
        sighash::{SigHashReusedValuesUnsync, calc_schnorr_signature_hash},
        sighash_type::SIG_HASH_ALL,
    },
    mass::MassCalculator,
    tx::*,
};
use secp256k1::{Keypair, Message, Secp256k1};
use serde_json::{Value, json};
use std::{
    error::Error,
    io::Write,
    path::Path,
    process::{Command, Stdio},
};

type Result<T> = std::result::Result<T, Box<dyn Error>>;
fn signature(tx: &MutableTransaction<Transaction>, i: usize, key: &Keypair) -> Vec<u8> {
    let hash = calc_schnorr_signature_hash(
        &tx.as_verifiable(),
        i,
        SIG_HASH_ALL,
        &SigHashReusedValuesUnsync::new(),
    );
    let mut signature = key
        .sign_schnorr(Message::from_digest(hash.as_bytes()))
        .as_ref()
        .to_vec();
    signature.push(SIG_HASH_ALL.to_u8());
    signature
}
fn set_mass(tx: &mut Transaction, entry: &UtxoEntry) -> Result<()> {
    let mass = MassCalculator::new_with_consensus_params(&TESTNET_PARAMS)
        .calc_contextual_masses(&PopulatedTransaction::new(tx, vec![entry.clone()]))
        .ok_or("invalid storage mass")?;
    tx.set_storage_mass(mass.storage_mass);
    tx.finalize();
    Ok(())
}
fn wire(tx: &Transaction) -> Value {
    let inputs:Vec<_>=tx.inputs.iter().map(|i|json!({"previousOutpoint":{"transactionId":i.previous_outpoint.transaction_id,"index":i.previous_outpoint.index},
        "signatureScript":hex::encode(&i.signature_script),"sequence":i.sequence,"sigOpCount":0,"computeBudget":i.compute_commit.compute_budget().unwrap_or_default()})).collect();
    let outputs:Vec<_>=tx.outputs.iter().map(|o|json!({"amount":o.value,"scriptPublicKey":{"version":o.script_public_key.version(),
        "scriptPublicKey":hex::encode(o.script_public_key.script())},"covenant":o.covenant.map(|c|json!({"authorizingInput":c.authorizing_input,"covenantId":c.covenant_id}))})).collect();
    json!({"id":tx.id(),"transaction":{"version":tx.version,"inputs":inputs,"outputs":outputs,"subnetworkId":tx.subnetwork_id.to_string(),
        "lockTime":tx.lock_time,"gas":tx.gas,"payload":"","mass":tx.storage_mass()}})
}
/// All keys here are disposable. Both owner recovery paths are signed and
/// verified before a plan can be returned for broadcast.
pub fn prepare(builder: &TxBuilder, wallet: &str, password: &str) -> Result<()> {
    let mut funding: Value = serde_json::from_reader(std::io::stdin())?;
    let root =
        Path::new(env!("CARGO_MANIFEST_DIR")).join("../wallet/target/debug/kaspaturbo-wallet");
    let address_cmd = Command::new(&root)
        .args(["address", wallet, password])
        .output()?;
    if !address_cmd.status.success() {
        return Err("cannot open funding wallet".into());
    }
    let address = std::str::from_utf8(&address_cmd.stdout)?.trim();
    let script_cmd = Command::new(&root).args(["script", address]).output()?;
    if !script_cmd.status.success() {
        return Err("invalid funding address".into());
    }
    let serialized = hex::decode(std::str::from_utf8(&script_cmd.stdout)?.trim())?;
    let destination = ScriptPublicKey::from_vec(0, serialized[2..].to_vec());
    let merchant_hash = blake2b_simd::Params::new()
        .hash_length(32)
        .hash(&serialized);
    let secp = Secp256k1::new();
    let agent = Keypair::new(&secp, &mut secp256k1::rand::thread_rng());
    let owner = Keypair::new(&secp, &mut secp256k1::rand::thread_rng());
    let state = state! {agent:agent.x_only_public_key().0.serialize().to_vec(),owner:owner.x_only_public_key().0.serialize().to_vec(),
    merchant_hash:merchant_hash.as_bytes().to_vec(),max_fee:1_000_000i64};
    let contract = builder.genesis_output("Budget", state.clone(), 300_000_000)?;
    funding["contract_script"] = json!(hex::encode(contract.script_public_key.script()));
    let mut child = Command::new(root)
        .args(["sign-research-genesis", wallet, password])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()?;
    child
        .stdin
        .take()
        .ok_or("signer stdin")?
        .write_all(&serde_json::to_vec(&funding)?)?;
    let signed = child.wait_with_output()?;
    if !signed.status.success() {
        return Err("genesis signer failed".into());
    }
    let genesis: Transaction = serde_json::from_value(
        serde_json::from_slice::<Value>(&signed.stdout)?["transaction"].clone(),
    )?;
    let first = CovenantOutput::from_tx(&genesis, 0)?;
    let build_reclaim = |c: &CovenantOutput| -> Result<Transaction> {
        let ctx = TxContext::new()
            .actor_input(
                "Budget",
                state.clone(),
                EntryCall::new("reclaim").args_with(|tx, i| args![signature(tx, i, &owner)]),
                c.outpoint,
                c.utxo.clone(),
                0,
            )
            .output(destination.clone(), None, c.utxo.amount - 1_000_000);
        let mut tx = builder.build(&ctx)?;
        set_mass(&mut tx, &c.utxo)?;
        Ok(tx)
    };
    let sign_agent = |tx: &MutableTransaction<Transaction>, i| -> Vec<ArgValue> {
        args![signature(tx, i, &agent)]
    };
    let ctx = TxContext::new()
        .actor_input(
            "Budget",
            state.clone(),
            EntryCall::new("purchase").args_with(sign_agent),
            first.outpoint,
            first.utxo.clone(),
            0,
        )
        .output(destination.clone(), None, 20_000_000)
        .actor_output(
            "Budget",
            state.clone(),
            CovenantBinding::new(0, first.covenant_id),
            279_000_000,
        );
    let mut allowed = builder.build(&ctx)?;
    set_mass(&mut allowed, &first.utxo)?;
    let change = CovenantOutput::from_tx(&allowed, 1)?;
    let mut denied = allowed.clone();
    denied.outputs[0].value -= 1; // Fee becomes 1,000,001, one sompi above the covenant ceiling.
    let original = MutableTransaction::with_entries(allowed.clone(), vec![first.utxo.clone()]);
    let original_digest = calc_schnorr_signature_hash(
        &original.as_verifiable(),
        0,
        SIG_HASH_ALL,
        &SigHashReusedValuesUnsync::new(),
    );
    let offset = denied.inputs[0]
        .signature_script
        .windows(66)
        .position(|w| {
            w[0] == 65
                && w[65] == 1
                && secp256k1::schnorr::Signature::from_slice(&w[1..65]).is_ok_and(|sig| {
                    secp.verify_schnorr(
                        &sig,
                        &Message::from_digest(original_digest.as_bytes()),
                        &agent.x_only_public_key().0,
                    )
                    .is_ok()
                })
        })
        .ok_or("agent signature missing")?
        + 1;
    let sig = signature(
        &MutableTransaction::with_entries(denied.clone(), vec![first.utxo.clone()]),
        0,
        &agent,
    );
    denied.inputs[0].signature_script[offset..offset + 65].copy_from_slice(&sig);
    set_mass(&mut denied, &first.utxo)?;
    if execute_transaction_with_covenants(&mut denied.clone(), vec![first.utxo.clone()]).is_ok() {
        return Err("forbidden variant passed the VM".into());
    }
    println!(
        "{}",
        json!({"network":"kaspa:testnet-10","returnAddress":address,"covenantId":first.covenant_id,
        "genesis":wire(&genesis),"denied":wire(&denied),"allowed":wire(&allowed),"reclaim":wire(&build_reclaim(&change)?),"reclaimGenesis":wire(&build_reclaim(&first)?)})
    );
    Ok(())
}
