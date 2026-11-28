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
    let [operation, directory, password_path] = args.as_slice() else {
        bail!(USAGE)
    };
    let create = match operation.to_str() {
        Some("create") => true,
        Some("address") => false,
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
            .wallet_open(password, Some(NAME.into()), true, false)
            .await?
            .context("wallet returned no account descriptors")?;
        let [account] = descriptors.as_slice() else {
            bail!("expected one TN10 receiving account")
        };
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
