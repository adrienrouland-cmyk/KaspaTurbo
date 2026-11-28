# KaspaTurbo

Give your Codex agent a mission and a KAS budget. KaspaTurbo is a wallet for agents that need to buy something to finish a task. You choose the services they can use. A lead agent can delegate part of its budget to a researcher, and you can trace a charge from the researcher's API call back to the result it delivered.

**Working today.** Create an encrypted TN10 wallet, read a quote, approve a mission in a local browser and buy a marketing report through MCP. The reproducible rehearsal uses a simulated chain and a temporary Rust wallet. A live TN10 receipt is pending. [Run the CLI and MCP demo](GETTING_STARTED.md#connect-codex-and-approve-a-marketing-mission)

## From signup to the spending dashboard

The following walkthrough describes the intended product. The hackathon’s first end-to-end milestone is a single paid API call on Kaspa Testnet-10 (TN10).

> “Find our competitor’s latest announcement and tell me which line of our campaign should change. You have 10 test KAS for the mission, including up to 3 for research.”

![Planned journey from creating a KaspaTurbo account and pairing Codex to approving a mission, buying research, receiving the brief and reviewing the spend.](docs/diagrams/user-journey.svg)

1. **Create your account.** Sign up on KaspaTurbo and open your dashboard. From the wallet setup screen, create a local TN10 wallet, protect it with a password and save the recovery phrase privately.
2. **Fund the wallet and connect Codex.** Copy the receiving address, send test KAS and check the balance on the dashboard. Register the local Model Context Protocol (MCP) adapter in Codex and approve the pairing. Pairing lets Codex propose missions. Each mission still needs a spending authorization.
3. **Give Codex the task.** Type the brief in chat. Open the proposed mission in KaspaTurbo, review the network, the allowed service and recipient, and approve a cap of 10 test KAS including fees.
4. **Delegate the research.** Codex can assign the lookup to a subagent with 3 of the 10 test KAS. The parent then has 7 available. Both agents can use existing sources for free. The allocation itself costs nothing.
5. **Buy the missing information.** If the researcher needs a paid source, it requests an x402 quote. The wallet checks the merchant, resource, network, price and fees. Within the mandate, it reserves the funds and signs. An over-budget quote is declined before signing, and the agent can use another source or request a higher cap.
6. **Finish the mission.** The researcher returns the source. Codex delivers the revised campaign line in chat and cites the evidence. When the mission closes, settled receipts stay attached to it. Unused funds become available once outstanding payments have been reconciled.
7. **Review what the AI spent.** Open the completed mission in the dashboard. Select an agent to see its purchases, merchant charges, network fees, transaction IDs and delivery status. The mission total shows how much of the approved budget was actually used.

**Example dashboard at close** · Illustrative amounts in test KAS, assuming one delivered purchase and no pending payments.

| Agent | Merchant charges | Network fees | Total spent |
|---|---:|---:|---:|
| Codex, lead | 0.00 | 0.00 | 0.00 |
| Research subagent | 1.19 | 0.01 | 1.20 |
| **Mission total** | **1.19** | **0.01** | **1.20** |

Of the **10.00** approved, **8.80** goes back to the available balance. That includes the researcher's unused **1.80**. Opening its receipt shows which API call produced the source cited in the brief.

## How a payment works

![Target architecture. The owner approves spending through the dashboard. Codex uses the MCP adapter to request a purchase. The local Rust wallet signs, the Kaspa node reports settlement, and the merchant returns the result.](docs/diagrams/architecture.svg)

| Component | Responsibility |
|---|---|
| Dashboard · React and TypeScript | Pair an assistant, approve or stop a mission, inspect balances and open receipts. |
| MCP adapter · Node.js and TypeScript | Bind each tool call to an authenticated agent and its mandate. Codex can also initiate wallet setup and send the owner to the private setup screen. |
| Local wallet · Rust and Rusty Kaspa Wallet API | Check the final transaction against the mandate, reserve the budget and UTXOs, sign locally and reconcile settlement with the Kaspa node. |
| x402 client · Node.js and TypeScript | Read the merchant's HTTP 402 quote, request a signed proof from the wallet and retry the request with that proof to retrieve the result. |
| Local storage · SQLite and encrypted wallet files | Persist mandates, reservations, attempts and receipts in SQLite. Keep signing keys in the encrypted wallet store. |

Each purchase has a stable ID. If the connection drops after broadcast, the wallet can look up the same attempt. A receipt tracks settlement and delivery separately so the dashboard can show **paid, awaiting delivery**. [Architecture](ARCHITECTURE.md) · [Exact-payment integration](https://kaspa-x402.org/docs/integration/)

**Covenant experiment.** The first version enforces spending limits in the local wallet. The planned TN10 experiment tests whether a Kaspa covenant can restrict a child agent’s recipient and preserve that restriction on change. Two API routes sharing one recipient still need a resource check in the wallet. [Acceptance criteria](IMPLEMENTATION_PLAN.md) · [Argent starter](https://github.com/argent-lang/argent-template)

## What you can verify

- **Public network check.** Query a TN10 node from a fresh clone and compare the network name with the recorded observation. [Getting started](GETTING_STARTED.md)
- **First payment milestone.** Buy one response from a TN10 merchant, record the accepted transaction and match it to the delivered content. Account signup, the full dashboard and subagent delegation are part of the target journey. [Demo runbook](DEMO.md)
- **Mainnet reference.** The Parallel search router quoted 0.50 KAS before network fees and advertised downstream settlement on Base. The recorded observation covers the quote only. A TN10 mandate must reject that mainnet quote. [Parallel quote](https://kaspa-402-outbound.kaspadev.workers.dev/exact?target=parallel) · [Parallel status](https://parallelmpp.dev/api/x402/status) · [TN10 example service](https://www.kaspa-402.org/get-started)

## Work on the project

Start with the [product scope](PRODUCT.md) and the [implementation plan](IMPLEMENTATION_PLAN.md). The [MCP contracts](API_CONTRACTS.md) define what an agent can request. The [contributor instructions](AGENTS.md) cover development and verification.

KaspaTurbo handles the buyer's side of a payment. Its companion project helps merchants expose a paid API. [KaspaConnector](https://github.com/adrienrouland-cmyk/KaspaConnector)
