# Getting started and verification

## Check the network from a fresh clone

Run this public, read-only request with curl and an internet connection.

```sh
curl -fsSL --max-time 15 https://api-tn10.kaspa.org/info/blockdag
```

On November 28, 2026, the node reported `networkName=kaspa-testnet-10` and `virtualDaaScore=635369596`. The score changes over time. This records an API response.

## First payment test

1. Prepare a disposable TN10 wallet and fund it with test KAS. Keep the key outside the repository. [Testnet guide](https://www.kaspa-402.org/get-started)
2. Choose a merchant that advertises TN10 and inspect its current quote, recipient and price. [Exact-payment example](https://kaspa-x402.org/)
3. Check that the balance covers the price and fees, and that the mandate allows the resource. Use the team's chosen compatible client.
4. Record the client version, redacted command, network, transaction ID, output index, price, fee, acceptance status and delivered content or its hash. Save a dated capture for offline rehearsal.

The next payment milestone is an accepted transaction and a delivered result from the same TN10 merchant purchase.

## Rust TN10 wallet without interactive input

On macOS or Linux, use Rust 1.91 or later, a C compiler and OpenSSL for the test. The recorded Mac build used Homebrew's Rust, protobuf and CMake packages. From the repository root, build the native binary. The Wallet API creates an encrypted BIP32 account on disk and derives its address offline. The network is fixed to `testnet-10`. [Kaspa Wallet API](https://docs.kaspa.org/integrate/wallet)

```sh
cargo build --locked --manifest-path wallet/Cargo.toml
sh wallet/tests/roundtrip.sh
```

The binary takes a wallet directory and a private file containing a single-line password. It prints the public address to stdout. For first-time setup on macOS, run this in a POSIX shell:

```sh
umask 077
store_parent="$HOME/Library/Application Support/KaspaTurbo"
secret_parent="$HOME/.config/kaspaturbo"
mkdir -p "$store_parent" "$secret_parent"
# noclobber protects an existing unlock file.
(set -C && openssl rand -hex 32 > "$secret_parent/tn10.password") &&
  wallet/target/debug/kaspaturbo-wallet create "$store_parent/tn10" "$secret_parent/tn10.password" </dev/null
```

Reopen the wallet and read its address in a separate process:

```sh
wallet/target/debug/kaspaturbo-wallet address "$HOME/Library/Application Support/KaspaTurbo/tn10" "$HOME/.config/kaspaturbo/tn10.password" </dev/null
```

Back up the wallet directory and unlock file in private storage. Together they grant access to the test funds. Share only the public TN10 address to receive funds.

**Recorded on November 28, 2026, on macOS arm64.** Rust 1.100.0 and kaspa-wallet-core 2.1.0. Creating and reopening the wallet in separate processes with stdin set to `/dev/null` returned the same TN10 address:

```text
kaspatest:qruyn8hwpt3an8tkfqllz973n0r8xv6dkkrvxvjvr8sfjc4u7s0uxlql2wxjj
```

The temporary-wallet test also rejected duplicate creation at the same path, a wrong password and a missing unlock file. The persistent directory had mode 0700 and both the wallet and unlock file had mode 0600. A public read of `/info/blockdag` reported `kaspa-testnet-10` with a DAA score of 635379764. Creation and address derivation ran offline. The test did not transfer funds.

**Next milestone.** Observe a test deposit, then verify settlement and delivery for a TN10 purchase.

## Read a quote and make a CLI purchase

Use Node 24.10 or later. Run `npm ci` and build the Rust CLI above. Prices, fees and caps in CLI output are integer sompis (100,000,000 per TKAS).

- `npm run wallet -- balance RECEIVING_ADDRESS` reads TN10.
- `npm run wallet -- quote URL` returns the quote ID, recipient, price, fixed fee and SDK compatibility. With no URL it reads the public summary merchant. On November 28 the service offered 193385369 sompis but omitted the required `paymentFlow` field. The CLI shows `payable: false`.
- For payment, use an exact standard-native merchant compatible with SDK 1.0.1, such as your TN10 KaspaConnector route. Run `npm run wallet -- approve URL MERCHANT_ADDRESS CAP_SOMPI` to approve that exact resource and recipient. Keep the mission ID private.
- Run `npm run wallet -- purchase MISSION_ID PURCHASE_ID QUOTE_ID`. Reuse all three identifiers after a disconnect. A successful result includes the transaction ID, verified output, fee and purchased body. The wallet needs one non-coinbase P2PK output covering the price, 100000 sompis in fees and at least 25000000 sompis in change.
- The signer uses the local encrypted wallet. Override its paths with `KASPATURBO_WALLET` and `KASPATURBO_PASSWORD_FILE`. Set `KASPATURBO_STATE` to a private directory to override the SQLite location. All missions for one wallet must use the same journal.
- Run `node --test tests/purchase.test.ts` after building Rust. The test signs with a fresh wallet, simulates a lost response and retrieves the delivery with the original payment proof. A live TN10 settlement still requires a funded wallet.
