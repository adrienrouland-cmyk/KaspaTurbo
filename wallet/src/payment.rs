use anyhow::{Context, Result, ensure};
use kaspa_consensus_core::{sign, subnets::SUBNETWORK_ID_NATIVE, tx::*};
use kaspa_txscript::pay_to_address_script;
use kaspa_wallet_core::prelude::{Address, AddressPrefix};
use secp256k1::{Keypair, Message};
use serde::Deserialize;
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Intent {
    pub pay_to: String,
    pub amount: String,
    pub fee: String,
    pub coin_amount: String,
    pub previous_tx: String,
    pub previous_index: u32,
    pub storage_mass: u64,
    pub request_hash: String,
    pub payment_requirements_hash: String,
    pub payment_identifier: String,
    pub expires_at: String,
}
pub const FEE: u64 = 300_000;
pub fn script(address: &str) -> Result<(Address, String)> {
    let address = Address::try_from(address)?;
    ensure!(
        address.prefix == AddressPrefix::Testnet,
        "TN10 address required"
    );
    let spk = pay_to_address_script(&address);
    Ok((
        address,
        format!("{:04x}{}", spk.version(), hex::encode(spk.script())),
    ))
}
pub fn sign_payment(intent: Intent, payer: &Address, key: &Keypair) -> Result<Value> {
    let (merchant, merchant_script) = script(&intent.pay_to)?;
    let (_, payer_script) = script(&payer.to_string())?;
    ensure!(
        intent.fee.parse::<u64>()? == FEE,
        "rebuild wallet: fee differs from quote"
    );
    let value = intent.amount.parse::<u64>()?;
    let input_value = intent.coin_amount.parse::<u64>()?;
    let change = input_value
        .checked_sub(value)
        .and_then(|n| n.checked_sub(FEE))
        .context("insufficient funds")?;
    ensure!(
        value > 0 && change >= 25_000_000 && intent.storage_mass <= 100_000,
        "invalid output or mass"
    );
    let own_spk = pay_to_address_script(payer);
    let point = TransactionOutpoint::new(intent.previous_tx.parse()?, intent.previous_index);
    let tx = Transaction::new(
        0,
        vec![TransactionInput::new(point, vec![], 0, 1)],
        vec![
            TransactionOutput::new(value, pay_to_address_script(&merchant)),
            TransactionOutput::new(change, own_spk.clone()),
        ],
        0,
        SUBNETWORK_ID_NATIVE,
        0,
        vec![],
    );
    tx.set_storage_mass(intent.storage_mass);
    let tx = sign::sign(
        SignableTransaction::with_entries(
            tx,
            vec![UtxoEntry::new(input_value, own_spk, 0, false, None)],
        ),
        *key,
    )
    .tx;
    let id = tx.id().to_string();
    let version = "kaspa-x402-exact-request-authorization-v2";
    let fields = json!({"scope":version,"network":"kaspa:testnet-10","profile":"standard-native","transactionId":id,
        "paymentOutputIndex":0,"amount":intent.amount,"payTo":intent.pay_to,"payToScriptPublicKey":merchant_script,
        "paymentRequirementsHash":intent.payment_requirements_hash,"requestHash":intent.request_hash,
        "paymentIdentifier":intent.payment_identifier,"challengeId":null,"inputIndex":0,"expiresAt":intent.expires_at});
    // x402 signs canonical JSON with lexical object-key order.
    let sorted: BTreeMap<_, _> = fields.as_object().unwrap().iter().collect();
    let hash: [u8; 32] = Sha256::digest(serde_json::to_vec(&sorted)?).into();
    let authorization = json!({"version":version,"inputIndex":0,"expiresAt":intent.expires_at,
        "digest":hex::encode(hash),"signature":key.sign_schnorr(Message::from_digest(hash)).to_string()});
    let wire = json!({"version":0,"id":id,"lockTime":"0","subnetworkId":"00".repeat(20),"gas":"0","payload":"",
        "storageMass":intent.storage_mass.to_string(),
        "inputs":[{"previousOutpoint":{"transactionId":intent.previous_tx,"index":intent.previous_index},
        "signatureScript":hex::encode(&tx.inputs[0].signature_script),"sequence":"0","sigOpCount":1,
        "utxo":{"amount":intent.coin_amount,"scriptPublicKey":payer_script}}],
        "outputs":[{"value":intent.amount,"scriptPublicKey":merchant_script},{"value":change.to_string(),"scriptPublicKey":payer_script}]});
    Ok(
        json!({"transaction":serde_json::to_string(&wire)?,"transactionId":id,"transactionEncoding":"kaspa-sdk-safe-json-v2.0.0",
        "paymentOutputIndex":0,"authorization":authorization,"inputOutpoints":[{"txid":intent.previous_tx,"index":intent.previous_index}],
        "payerAddress":payer.to_string(),"fundingSource":"hot-wallet"}),
    )
}
