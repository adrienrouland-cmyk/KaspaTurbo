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

## Working today

The researcher bought the team's sample acquisition report on **TN10 for 0.20 TKAS plus 0.003 TKAS in fees**. The merchant delivered the report over HTTP 200. It identified Search as the qualifying campaign, with 48 acquisitions at €12 each. The MCP rehearsal uses the same Rust signer with a disposable wallet and simulated chain. [Verified payment](https://api-tn10.kaspa.org/transactions/901edb1ae4c521b00d9dbc62c8421ea6d66e06a61516feede192e6feb12c642d)

The Argent covenant passed an independent TN10 exercise. A node rejected a correctly signed spend one sompi above the fee limit, then accepted the permitted spend and the owner's recovery. The x402 purchase uses the application-enforced child budget. [Covenant evidence and reproduction](GETTING_STARTED.md#verify-the-research-covenant)

Platform signup and the consolidated spending dashboard are the product experience described above. The current entry points are the CLI, the local approval page, MCP and the [owner dashboard](GETTING_STARTED.md#run-the-owner-dashboard), which creates the wallet, approves and delegates missions and pauses agents through a local API. Its charts and visualizer still use demo data. [Set up the wallet and run a purchase](GETTING_STARTED.md)
