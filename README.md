# KaspaTurbo

**A Kaspa wallet for AI agents.** Give an agent a task, a budget in KAS and permission to use specific paid services. It can buy the data it needs, delegate part of its budget to a subagent and return its work with a receipt for each purchase.

Agents connect through the Model Context Protocol (MCP). The same spending rules apply whether the mission starts in Claude Code, Codex or another MCP client. Your encrypted wallet and signing keys stay on your machine.

## User journey

> “Find the competitor announcement that affects our launch. Suggest one change to our campaign and cite the source. You have 10 KAS for the mission, including up to 3 KAS for research.”

1. **Set up your account and wallet.** Create your KaspaTurbo account, open the dashboard and set up your local wallet. Back it up, fund its receiving address and pair your AI agent through MCP.
2. **Authorize the mission.** Give the agent the brief in chat. Review the service, payment address, network and maximum spend in KaspaTurbo. Your approval covers the merchant price and network fees.
3. **Let the agent do the research.** The lead can allocate 3 KAS to a researcher, leaving 7 KAS for its own work. If a paid source is useful, the researcher requests a quote. The wallet checks the full cost against the research budget before signing.
4. **Read the result and review the spend.** The agent returns the revised campaign line with its source. Open the completed mission in the dashboard to see which agent paid which merchant, inspect the transaction and check how much budget came back.

![Example mission activity from wallet setup to close. The researcher receives a 3 KAS allocation and spends 1.20 KAS including fees. Of the 10 KAS approved, 8.80 remains.](docs/diagrams/user-journey.svg)

## How a payment works

The merchant returns an HTTP `402 Payment Required` response with a price and a recipient. When an agent accepts the quote, KaspaTurbo checks the approved resource, recipient, network and remaining budget. It reserves funds in SQLite and asks the local Rust wallet to sign.

![Payment sequence between an AI agent, the local KaspaTurbo service, an x402 merchant and Kaspa. The merchant delivers the resource and KaspaTurbo verifies settlement before returning a receipt.](docs/diagrams/architecture.svg)

KaspaTurbo tracks **settlement** and **delivery** separately. If the network accepts a payment but the merchant's response is interrupted, the receipt can show *paid, awaiting delivery*. Retrying with the same purchase ID reuses the signed payment. [Architecture](ARCHITECTURE.md) · [MCP tools](API_CONTRACTS.md)

## Working today

The local CLI and MCP server support encrypted wallets for Kaspa Testnet-10, browser-based mission approval, fee-inclusive spending caps, child budgets and x402 purchases. In the reproducible local run, a researcher bought an acquisition report for **0.20 test KAS plus a 0.001 test KAS fee**. The Rust wallet signed the transaction, the merchant verified it and the same purchase ID retrieved the receipt after a retry.

That run uses a simulated chain. A live TN10 settlement receipt is pending. Platform signup and the consolidated spending dashboard are the product experience described above. The current entry points are the CLI, the local approval page and MCP. [Set up the wallet and run a purchase](GETTING_STARTED.md)
