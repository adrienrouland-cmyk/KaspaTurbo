# KaspaTurbo

**A Kaspa wallet for AI agents.** Give an agent a task, a budget in KAS and permission to use specific paid services. It can buy the data it needs, delegate part of its budget to a subagent and return its work with a receipt for each purchase.

Agents connect through the Model Context Protocol (MCP). The same spending rules apply whether the mission starts in Claude Code, Codex or another MCP client. Your encrypted wallet and signing keys stay on your machine.

## User journey

1. **Create your KaspaTurbo account.** Sign up and open your dashboard. Start by setting up the wallet your agents will use.
2. **Fund your wallet.** Create the wallet on your machine, save its recovery details privately and copy its receiving address. Send KAS to that address and check that the deposit appears in your balance.
3. **Connect your AI agent.** Pair an MCP client such as Claude Code or Codex with KaspaTurbo. Open that client’s chat to give the agent its first task.
4. **Describe the mission in chat.** For example: *“Find our competitor’s latest announcement. Suggest one change to our launch campaign and cite your source.”* The agent proposes a research mission for you to review.
5. **Approve what the agent can spend.** Open the approval page, check the network and allowed merchant, and set a 10 KAS cap including fees. In this example, you allow up to 3 KAS for a research subagent. Approve the mission so work can begin.
6. **Read the result in chat.** The researcher uses 1.20 KAS of its allocation to buy a report. The lead agent returns the suggested campaign change with a link to the source. The mission closes and its unused funds become available again.
7. **Review the purchase in your dashboard.** Return to KaspaTurbo, open the completed mission and select the research agent’s purchase. Its receipt shows the merchant, the 1.19 KAS price, the 0.01 KAS network fee, the transaction ID and whether the report was delivered. The mission summary shows **1.20 KAS spent** and **8.80 KAS unused**.

![User journey from account creation and wallet funding through agent pairing, mission approval and delivery, ending at the completed mission and its purchase receipt in the dashboard.](docs/diagrams/user-journey.svg)

## How a payment works

The merchant returns an HTTP `402 Payment Required` response with a price and a recipient. When an agent accepts the quote, KaspaTurbo checks the approved resource, recipient, network and remaining budget. It reserves funds in SQLite and asks the local Rust wallet to sign.

![Payment sequence between an AI agent, the local KaspaTurbo service, an x402 merchant and Kaspa. The merchant delivers the resource and KaspaTurbo verifies settlement before returning a receipt.](docs/diagrams/architecture.svg)

KaspaTurbo tracks **settlement** and **delivery** separately. If the network accepts a payment but the merchant's response is interrupted, the receipt can show *paid, awaiting delivery*. Retrying with the same purchase ID reuses the signed payment. [Architecture](ARCHITECTURE.md) · [MCP tools](API_CONTRACTS.md)

## Getting started and testing

Follow these steps on macOS or Linux to run a complete purchase locally. The demo creates its own encrypted wallet, grants a research agent a budget and starts a sample merchant on localhost. You can run it from a terminal before connecting an AI client.

### 1. Install and build

Use Git, **Node.js 24.10 or later** with npm, and **Rust 1.91 or later** with Cargo. Have a native C/C++ toolchain, CMake, the Protocol Buffers compiler (`protoc`) and the OpenSSL CLI available. Start in the directory where you want to keep the two projects.

```sh
git clone https://github.com/adrienrouland-cmyk/KaspaTurbo.git
git clone https://github.com/adrienrouland-cmyk/KaspaConnector.git
cd KaspaTurbo
npm ci
npm --prefix ../KaspaConnector ci
cargo build --locked --manifest-path wallet/Cargo.toml
```

Run the remaining commands from the **KaspaTurbo repository root**. KaspaConnector supplies the merchant and sample report for the end-to-end demo.

### 2. Run the checks

```sh
npm run typecheck
sh wallet/tests/roundtrip.sh
npm test
```

The wallet check creates an encrypted wallet, reopens it in a second process and checks that both processes return the same address. Expected errors for a duplicate wallet, a wrong password and a missing password file are followed by `OK: same TN10 address after restart`. The Node tests exercise budget limits, delegation, browser approval, MCP calls and purchase recovery. They need permission to listen on localhost.

### 3. Run a complete example purchase

```sh
node demo/check-marketing.ts ../KaspaConnector
```

The script starts the merchant and MCP server, allocates **3 KAS** of a **10 KAS** mission to a researcher, buys the report, looks up the receipt again and returns the unused budget. Signing and merchant verification run locally against a **simulated chain**. This run needs no funded wallet or AI account.

Look for `"mode": "simulation"` and `"priceSompi": "20000000"` in the JSON output. The report costs **0.20 KAS** before the fee in `feeSompi`. The qualifying campaign is **Search** (`Recherche` in the sample data), with **48 acquisitions for €576**, or **€12 per acquisition**. With the sample fee of 0.003 KAS, the final `budget.available` is `"979700000"` (9.797 KAS). All monetary fields here use integer sompis (100,000,000 per KAS).

### 4. Try the same mission in an AI chat

For a local Codex client, register the demo MCP server once:

```sh
codex mcp add turbo-demo -- "$(command -v node)" \
  "$PWD/demo/marketing.ts" "$PWD/../KaspaConnector"
codex mcp get turbo-demo
```

Start a new chat with `turbo-demo` enabled and paste this prompt:

> Use turbo-demo to give a researcher named research 3 KAS from the 10 KAS mission. Buy the acquisition report once. Among campaigns with at least 40 acquisitions, which has the lowest cost per acquisition? Show the figures and the receipt, close the research mission and report the remaining budget.

For another local MCP client, configure a **stdio** server with the same Node executable and the same two absolute path arguments. Each launch of this demo server creates a new disposable wallet and mission.

### 5. Verify or make a public testnet payment (optional)

To inspect an existing purchase without funding a wallet, open the [recorded TN10 transaction](https://api-tn10.kaspa.org/transactions/901edb1ae4c521b00d9dbc62c8421ea6d66e06a61516feede192e6feb12c642d?outputs=true). Check that `is_accepted` is `true` and that output 0 pays the merchant **20,000,000 sompis**. The merchant receipt separately records delivery of the report.

For your own purchase, [create and fund a dedicated TN10 wallet](GETTING_STARTED.md#rust-tn10-wallet-without-interactive-input) and choose a compatible x402 exact merchant on TN10. Set `MERCHANT_URL` to the full resource URL, then run:

```sh
npm run wallet -- quote "$MERCHANT_URL"
```

Check `payable: true`, the recipient, price and fee. To buy from chat, follow the [browser approval and MCP setup](GETTING_STARTED.md#connect-codex-and-approve-a-marketing-mission) with that URL and your chosen cap. For a terminal-only purchase, use the [CLI approval, purchase and recovery commands](GETTING_STARTED.md#read-a-quote-and-make-a-cli-purchase). A successful live run has both an accepted TN10 transaction ID and a delivered merchant response.

To use the sample merchant on macOS with your funded wallet, run the first command to inspect its quote. The second command authorizes a real **testnet** purchase for 0.20 TKAS plus the fee shown in the quote.

```sh
node demo/tn10.ts ../KaspaConnector
node demo/tn10.ts ../KaspaConnector --buy
```

If settlement is pending, resume the saved purchase using the [TN10 recovery instructions](GETTING_STARTED.md#verified-tn10-purchase). The [research covenant guide](GETTING_STARTED.md#verify-the-research-covenant) covers a separate test of on-chain spending limits, first in the local VM and then on TN10.

## Working today

The researcher bought the team's sample acquisition report on **TN10 for 0.20 TKAS plus 0.003 TKAS in fees**. The merchant delivered the report over HTTP 200. It identified Search as the qualifying campaign, with 48 acquisitions at €12 each. The MCP rehearsal uses the same Rust signer with a disposable wallet and simulated chain. [Verified payment](https://api-tn10.kaspa.org/transactions/901edb1ae4c521b00d9dbc62c8421ea6d66e06a61516feede192e6feb12c642d)

The Argent covenant passed an independent TN10 exercise. A node rejected a correctly signed spend one sompi above the fee limit, then accepted the permitted spend and the owner's recovery. The x402 purchase uses the application-enforced child budget. [Covenant evidence and reproduction](GETTING_STARTED.md#verify-the-research-covenant)

Platform signup and the consolidated spending dashboard are the product experience described above. The current entry points are the CLI, the local approval page and MCP. [Set up the wallet and run a purchase](GETTING_STARTED.md)

**Live TN10 demo with two Codex agents.** A Codex manager launches a separate researcher with 3 TKAS. The researcher buys the marketing report through its own MCP session and returns the figures and receipt to the manager. [Run the prompt and verify the payment](GETTING_STARTED.md#run-a-real-codex-researcher-on-tn10)
