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
- Run `npm run wallet -- purchase MISSION_ID PURCHASE_ID QUOTE_ID`. Reuse all three identifiers after a disconnect. A successful result includes the transaction ID, verified output, fee and purchased body. The wallet needs one non-coinbase P2PK output covering the price, 300000 sompis in fees and at least 25000000 sompis in change.
- The signer uses the local encrypted wallet. Override its paths with `KASPATURBO_WALLET` and `KASPATURBO_PASSWORD_FILE`. Set `KASPATURBO_STATE` to a private directory to override the SQLite location. All missions for one wallet must use the same journal.
- Run `node --test tests/purchase.test.ts` after building Rust. The test signs with a fresh wallet, simulates a lost response and retrieves the delivery with the original payment proof.

## Connect Codex and approve a marketing mission

Build the Rust binary and run `npm ci` here. The owner and the stdio adapter run on the same trusted machine and use the same private SQLite directory. An agent with unrestricted shell access to the owner's wallet files is outside this isolation model. Use MCP tool access for a scoped agent and separate OS permissions when hosting untrusted code.

1. Choose a new private session-file path. From a terminal, run `node src/approval.ts SESSION_FILE URL LIMIT_SOMPI`. The owner opens the printed loopback link, reviews the exact URL, recipient and cap, and clicks **Approve this budget**. A one-use page creates the session file with mode 0600.
2. Register the local adapter with `codex mcp add kaspaturbo -- node "/absolute/path/KaspaTurbo/src/mcp.ts" "/absolute/path/mission.session"`. Start a chat with that server enabled. Only the owner CLI can approve a root budget.
3. Ask: “Get the acquisition report once. Among campaigns with at least 40 acquisitions, which has the lowest cost per acquisition? Cite the figures, fee and payment receipt.” The assistant can call `wallet_status`, `quote`, `purchase` and `purchase_status`. Reuse the purchase ID to recover the result.

### Rehearse the whole purchase without network funds

Install the team's [KaspaConnector merchant](https://github.com/adrienrouland-cmyk/KaspaConnector) in a separate checkout and run `npm ci` there. From KaspaTurbo run `node demo/check-marketing.ts /absolute/path/KaspaConnector`. For the same rehearsal in a chat use `codex mcp add turbo-demo -- node "/absolute/path/KaspaTurbo/demo/marketing.ts" "/absolute/path/KaspaConnector"`. The demo creates a disposable encrypted wallet and an example mandate. A local simulated chain supplies its UTXOs. Signing and merchant verification use the real wallet and x402 SDK. All tool outputs carry `mode: simulation`. Restarting this demo opens a fresh disposable session.

In the MCP rehearsal on November 28, the companion merchant delivered 48 acquisitions on €576 of search spend (€12 per acquisition). The original simulated purchase cost 0.20 TKAS plus 0.001 TKAS. The current rehearsal uses the 0.003 TKAS fee verified on TN10. Reopening the receipt preserved the single debit. The loopback approval test and the independent MCP SDK client test also passed.

## Give a researcher a separate budget

Ask Codex to delegate 300000000 sompis from a 1000000000-sompi root mandate to `research`. The parent has 700000000 left for its own purchases. For a separate assistant with child-only tools, start the same MCP server with `SESSION_FILE.children/research.session` as its only session file. Assign that configuration to the researcher. KaspaTurbo creates a spending mandate and its private session file. Starting a separate model process is the host's responsibility.

The rehearsal delegates, purchases as the researcher and closes the child. The ledger test separately covers the 10 / 3 / 1.20 scenario, rejects the next 2 and returns 1.80 after reconciliation. These allocations use SQLite and share one TN10 signing wallet.

## Verified TN10 purchase

On November 28, 2026 a child of a 10-TKAS mission bought the team's sample acquisition report under a 3-TKAS allocation. The merchant received 20000000 sompis at output 0. The input minus both outputs was 300000 sompis. The merchant returned HTTP 200 with the fictional October campaign data. Search had 48 acquisitions for €576, the only campaign to reach the requested 40 acquisitions. The sample names and numbers come from KaspaConnector's fixture. [TN10 payment and outputs](https://api-tn10.kaspa.org/transactions/901edb1ae4c521b00d9dbc62c8421ea6d66e06a61516feede192e6feb12c642d)

To reproduce against your funded TN10 wallet on macOS, run `node demo/tn10.ts /absolute/path/KaspaConnector` to inspect the route, then repeat with `--buy` to authorize one 0.203-TKAS purchase. The command persists a separate encrypted merchant wallet, the local merchant database and the purchase reference. Repeating `--buy` retrieves the same order. If the merchant has received the proof but the transaction is still unconfirmed, `--resume` resubmits the original signed artifact and requests delivery again. This recovery was needed in the live rehearsal.

The first attempt used a fee of 100000 sompis. The node required at least 203600 for its 2036 compute mass. The first transaction never settled. Its input was subsequently spent by the accepted covenant genesis below. Only after checking that conflicting input on TN10 did the journal release the old reservation. The successful purchase uses 300000 sompis. Future relay conditions can change.

## Verify the research covenant

The Argent contract binds the research agent's signature, the merchant script, the maximum fee and the successor holding the change. The owner has a separate recovery entry. The standard-native x402 purchase uses a version-0 payment. The independent covenant exercise uses version-1 transactions.

1. From the repository root, build the wallet and run `cargo run --locked --manifest-path covenant/Cargo.toml` with Rust 1.94 or later. The executable compiles the Argent source and tests an allowed spend, an unauthorized destination and an excessive fee in the local VM.
2. For a new TN10 exercise, select a dedicated free funding outpoint in the owner's wallet. Choose a private plan-file path outside Git. Run `node demo/covenant-tn10.ts prepare PLAN TXID INDEX`. This creates a three-TKAS contract, pre-signs the normal and emergency recovery paths back to the owner and saves the plan locally.
3. Run `node demo/covenant-tn10.ts submit PLAN` to publish the genesis, attempt the prohibited spend, publish the allowed spend and reclaim the remainder. Each accepted transaction costs 0.01 TKAS. The 0.20-TKAS demonstration output also returns to the owner's wallet. The three fees total 0.03 TKAS. Resume with the same plan after interruption. Use `node demo/covenant-tn10.ts recover PLAN` for owner recovery if the exercise stops after funding.

| November 28 TN10 observation | Evidence |
|---|---|
| Three-TKAS budget created | [Genesis transaction](https://api-tn10.kaspa.org/transactions/4b258082f5b01879a86fb51b1b4061e6c84bac80bb5d03b4eaa40f1aa802ced3) |
| Signed fee of 1000001 sompis rejected against a 1000000-sompi cap | Node response for candidate `d93cde3656a4eae61ef7ca5431caa8d61b05f6269730716f7e5ed1da0bd5d177` ended with “script ran, but verification failed”. |
| Permitted spend accepted with the restricted successor at output 1 | [Restricted spend](https://api-tn10.kaspa.org/transactions/a70a4336ff4ef1d573e650208cbe79b1a3994a3e8ec50adb481845bf28cafd8e) |
| Owner recovered the remainder | [Recovery transaction](https://api-tn10.kaspa.org/transactions/e373f7e2de88c48e6486e6bc2c4fdee36b19d1215510fd29fa43aae4fd94b34f) |

## Run the owner dashboard

The Next.js dashboard lives in `frontend/` and needs Node 20 or later. Without `NEXT_PUBLIC_TURBO_API` it runs in demo mode with fictional data stored in the browser.

```sh
npm run api                                   # 127.0.0.1:8787, uses the wallet and journal above
cd frontend && npm ci
NEXT_PUBLIC_TURBO_API=http://127.0.0.1:8787 npm run dev -- --port 3100
```

Open `http://localhost:3100/app`. The dashboard creates the master wallet, then **Launch & deploy** approves a mission from an x402 URL and a KAS budget, delegates sub-agent budgets and pauses agents. Each deployed agent gets a private session file; register it with `src/mcp.ts` to let an MCP client spend under that mandate. The Dashboard charts, the Visualizer and the bill tiles still show demo data.

**Recorded on November 28, 2026, on macOS arm64 with Node 26.8.1.** `node --test tests/api.test.ts` passed five tests with a fake wallet and quote: wallet 404 then creation, a deploy that binds a 0600 session file, a 3-of-10 delegation and a refused over-allocation, refusal of a budget below price plus fee and of an SDK-incompatible quote, pause blocking a reservation until resume, and rejection of a foreign origin. In the browser, the dashboard on port 3200 read `GET /wallets/master` (404) and `GET /agents` (200) through the CORS preflight. `POST /wallets/master` returned 503 because this machine could not build the Rust wallet: Rust 1.90 was installed and the update to 1.91 failed for lack of disk space. A live mission deploy against a merchant was not exercised.

## Run a real Codex researcher on TN10

On the funded demo machine, install the companion merchant and build the wallet as above. Put the authenticated Codex CLI on PATH (`codex login status`). This run uses two Codex model sessions and requires network access to Codex and TN10. From the KaspaTurbo checkout:

```sh
node demo/codex-tn10.ts ../KaspaConnector --run \
  "Give a researcher 3 TKAS. Have them buy the acquisition report and tell me which campaign to keep among those with at least 40 acquisitions. Include the receipt."
```

The explicit run authorizes one report costing 0.20 TKAS plus 0.003 TKAS in fees. The manager receives a single MCP tool, `launch_researcher`. Calling it allocates 3 TKAS from a 10-TKAS mission and launches a separate Codex CLI process. Its MCP server binds only the child's session. The researcher reads the quote and invokes `purchase_report` itself. The two sessions use distinct wallet tools. Shell access is disabled in the demo's Codex configuration. The Rust signer and funding address are shared, and SQLite enforces the child allocation.

The launcher checks the two session IDs, the child tool call, the HTTP 200 receipt, the parent and child debits, and the accepted TN10 output. It prints the brief and both agents' tool traces. On the same machine, repeating the command uses the same private mission and purchase ID, including after an interrupted run. Later runs return the previously bought report. The local KaspaConnector serves fictional campaign data.

On November 28, 2026, the parent launched the researcher, the child paid 20,000,000 sompis plus a 300,000-sompi fee, and the parent returned Search (48 acquisitions on €576). The parent spent zero directly and the child's remaining allocation was 279,700,000 sompis. [Accepted TN10 payment](https://api-tn10.kaspa.org/transactions/5f17260453a60f9eb4429bcbc3e49ac2171e6841124928703f553c82aa4783fb)

### Film a purchase from the dashboard mandate

On the filming Mac, keep the live UI, local dashboard API and marketing merchant running. The desktop entry point `demo-achat-live.mjs` calls `demo/dashboard-live.mjs` in this checkout. The runner pins the rehearsal's TN10 route, recipient, 0.20 TKAS price and 0.003 TKAS fee.

Create a named root mandate for the approved report with a 10-TKAS cap. Alternatively, run `node demo/dashboard-live.mjs --prepare "Marketing Live"` to create it through the dashboard API. Preparation does not purchase anything. Run `--check "Marketing Live"` before filming. The owner can resume a paused mandate from the fleet. With the dashboard visible, run `--buy "Marketing Live"` to launch the Codex manager and its researcher. Reuse the same name for recovery. The wallet card refreshes while the dashboard is visible and links to the public TN10 address balance. The fleet shows each agent's direct spending and remaining allowance.
