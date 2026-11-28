mod genesis;
mod payment;
use anyhow::{Context, Result, bail, ensure};
use kaspa_wallet_core::{prelude::*, storage::local::set_default_storage_folder};
use std::{
    env, fs,
    io::Read,
    os::unix::fs::{DirBuilderExt, PermissionsExt},
    path::Path,
    sync::Arc,
};

const NAME: &str = "kaspaturbo-tn10";
const USAGE: &str = "usage: kaspaturbo-wallet <create|address> <wallet-dir> <password-file>";

fn read_password(path: &Path) -> Result<Secret> {
    let mut file = fs::File::open(path).context("opening password file")?;
    let meta = file.metadata()?;
    ensure!(
        meta.is_file() && meta.permissions().mode() & 0o077 == 0,
        "password must be a private regular file (mode 600 or 400)"
    );
    let mut text = String::new();
    file.read_to_string(&mut text)
        .context("reading password file")?;
    let secret = Secret::from(text);
    ensure!(!secret.as_ref().is_empty(), "empty password file");
    Ok(secret)
}

#[tokio::main(flavor = "current_thread")]
async fn main() -> Result<()> {
    let args: Vec<_> = env::args_os().skip(1).collect();
    if let [operation, address] = args.as_slice() {
        if operation == "script" {
            println!(
                "{}",
                payment::script(address.to_str().context("invalid address")?)?.1
            );
            return Ok(());
        }
    }
    let [operation, directory, password_path] = args.as_slice() else {
        bail!(USAGE)
    };
    let create = match operation.to_str() {
        Some("create") => true,
        Some("address" | "sign-exact" | "sign-research-genesis") => false,
        _ => bail!(USAGE),
    };
    let password = read_password(Path::new(password_path))?;
    let directory = Path::new(directory);
    if create {
        // A fresh directory also makes concurrent creates fail without overwriting a wallet.
        fs::DirBuilder::new()
            .mode(0o700)
            .create(directory)
            .context("create requires a new wallet directory under an existing parent")?;
    }
    let directory = directory
        .canonicalize()
        .context("locating wallet directory")?;
    ensure!(
        fs::metadata(&directory)?.permissions().mode() & 0o077 == 0,
        "wallet directory must be private (mode 700)"
    );
    // SAFETY: one operation per process, on a single-thread runtime, before any wallet API call.
    unsafe {
        set_default_storage_folder(
            directory
                .to_str()
                .context("wallet path must be UTF-8")?
                .to_owned(),
        )?
    };
    let wallet = Arc::new(Wallet::try_new(
        Wallet::local_store()?,
        None,
        Some("testnet-10".parse()?),
    )?);
    let address = if create {
        let args = WalletCreateArgs::new(
            Some(NAME.into()),
            Some(NAME.into()),
            EncryptionKind::XChaCha20Poly1305,
            None,
            false,
        );
        let (_, _, _, account) = wallet
            .create_wallet_with_accounts(&password, args, None, None, WordCount::Words24, None)
            .await?;
        account.receive_address()?
    } else {
        let descriptors = wallet
            .clone()
            .wallet_open(password.clone(), Some(NAME.into()), true, false)
            .await?
            .context("wallet returned no account descriptors")?;
        let [account] = descriptors.as_slice() else {
            bail!("expected one TN10 receiving account")
        };
        if operation == "sign-exact" || operation == "sign-research-genesis" {
            let guard = wallet.guard();
            let account = wallet
                .get_account_by_id(&account.account_id, &guard.lock().await)
                .await?
                .context("missing account")?;
            let data = account.prv_key_data(password).await?;
            let xkey = data.payload.decrypt(None)?.get_xprv(None)?;
            let expected = account.receive_address()?;
            let derivation = account.as_derivation_capable()?.derivation();
            let index = derivation.receive_address_manager().index();
            let keys = derivation
                .get_range_with_keys(false, index..index + 1, false, &xkey)
                .await?;
            let (payer, secret) = keys.first().context("missing receive key")?;
            ensure!(payer == &expected, "unexpected signing key");
            let key = secp256k1::Keypair::from_secret_key(secp256k1::SECP256K1, secret);
            let input = std::io::stdin().lock().take(16384);
            let signed = if operation == "sign-exact" {
                payment::sign_payment(serde_json::from_reader(input)?, payer, &key)?
            } else {
                genesis::sign_genesis(serde_json::from_reader(input)?, payer, &key)?
            };
            wallet.close().await?;
            println!("{}", serde_json::to_string(&signed)?);
            return Ok(());
        }
        account
            .receive_address()
            .clone()
            .context("missing receive address")?
    };
    wallet.close().await?;
    ensure!(
        address.prefix == AddressPrefix::Testnet,
        "unexpected receive address network"
    );
    println!("{address}");
    Ok(())
}
