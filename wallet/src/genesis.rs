use anyhow::{Context, Result, ensure};
use kaspa_consensus_core::{
    config::params::TESTNET_PARAMS, mass::MassCalculator, sign, subnets::SUBNETWORK_ID_NATIVE,
    tx::*,
};
use kaspa_txscript::pay_to_address_script;
use kaspa_wallet_core::prelude::Address;
use secp256k1::Keypair;
use serde::Deserialize;
use serde_json::{Value, json};

#[derive(Deserialize)]
pub struct Funding {
    pub txid: String,
    pub index: u32,
    pub amount: u64,
    pub contract_script: String,
}

/// Owner-only genesis for the fixed three-TKAS independent covenant rehearsal.
pub fn sign_genesis(f: Funding, payer: &Address, key: &Keypair) -> Result<Value> {
    let script = hex::decode(f.contract_script)?;
    ensure!(
        script.len() == 35 && script[0..2] == [0xaa, 0x20] && script[34] == 0x87,
        "expected P2SH template"
    );
    let own = pay_to_address_script(payer);
    let change = f
        .amount
        .checked_sub(301_000_000)
        .context("insufficient funding")?;
    ensure!(change >= 25_000_000, "insufficient change");
    let outpoint = TransactionOutpoint::new(f.txid.parse()?, f.index);
    let mut tx = Transaction::new(
        1,
        vec![TransactionInput::new_with_compute_budget(
            outpoint,
            vec![],
            0,
            10,
        )],
        vec![
            TransactionOutput::new(300_000_000, ScriptPublicKey::from_vec(0, script)),
            TransactionOutput::new(change, own.clone()),
        ],
        0,
        SUBNETWORK_ID_NATIVE,
        0,
        vec![],
    );
    tx.populate_genesis_covenants(&[GenesisCovenantGroup::new(0, vec![0])])?;
    tx.finalize();
    let populated =
        SignableTransaction::with_entries(tx, vec![UtxoEntry::new(f.amount, own, 0, false, None)]);
    let mass = MassCalculator::new_with_consensus_params(&TESTNET_PARAMS)
        .calc_contextual_masses(&populated.as_verifiable())
        .context("storage mass")?;
    populated.tx.set_storage_mass(mass.storage_mass);
    let mut signed = sign::sign(populated, *key).tx;
    signed.finalize();
    Ok(json!({"id":signed.id(),"transaction":signed}))
}
