# MCP tools

The owner binds a private file to one mission through the local approval page. The stdio adapter derives its mission from this file. Monetary fields are decimal strings in sompis. Each result includes the execution mode.

| Tool | Input | Output |
|---|---|---|
| `wallet_status` | None | Available, reserved and spent amounts, approved URL and merchant, closed flag |
| `quote` | None | Quote ID, exact URL, TN10 recipient, price, fee and SDK compatibility |
| `purchase` | `quoteId`, `purchaseId` | Transaction ID, output index, price, fee, delivery state and purchased body |
| `purchase_status` | `purchaseId` | Stored receipt, unknown purchase, reserved purchase or paid purchase awaiting delivery |

Use the SHA-256 quote ID returned by the tool. A changed quote needs a new purchase ID. After a timeout, repeat the original purchase ID and quote ID. The journal keeps the original signed artifact until settlement can be reconciled.

[Owner approval, CLI and MCP commands](GETTING_STARTED.md#connect-codex-and-approve-a-marketing-mission)

## Delegated budgets

`delegate_budget({child,limitSompi})` reserves funds atomically from the root. A repeated name and allocation returns the existing child. The child inherits the exact merchant and resource. Child sessions can spend and close themselves. Only root sessions can delegate. The parent can route an operation to its own child by adding `child` to a quote, purchase or status call. The wallet can enforce the child's limits even when the parent dispatches the task.

`close_mission({child})` stops new charges for that child. Omitting the child stops the current session and its descendants. When outstanding settlements clear, the reconciled unused allocation returns to the parent. `spent` and `reserved` describe the selected agent. `totalSpent` and `totalReserved` include children.

## Dashboard HTTP API

`npm run api` (src/api.ts) serves the owner dashboard in `frontend/` on `127.0.0.1:8787`. It wraps the same Rust wallet and SQLite journal as the CLI and uses the same `KASPATURBO_WALLET`, `KASPATURBO_PASSWORD_FILE` and `KASPATURBO_STATE` variables. Sompi amounts are decimal strings.

| Route | Body | Result |
|---|---|---|
| `GET /wallets/master` | None | Address, network and balance in sompis, or 404 before creation. `balanceSompi` is `null` when the TN10 indexer is unreachable. |
| `POST /wallets/master` | `{}` | Creates the encrypted TN10 wallet and its random unlock file. 409 if it exists, 503 if the Rust binary is not built. |
| `GET /agents` | None | Every mission with its profile, budget, available, reserved and spent amounts, resource, merchant and MCP session file. |
| `POST /agents` | `name`, `role`, `category`, `template`, `resource`, `mandate.budgetSompi` and policy fields | Reads the resource's x402 quote, approves a root mission for that exact resource and merchant, and binds a private session file for `src/mcp.ts`. 422 for an incompatible quote or a budget below one purchase including fees. |
| `POST /agents/:id/sub-agents` | `name`, `mandate.budgetSompi` | Delegates part of the parent's available budget (same resource and merchant) and binds `SESSION.children/NAME.session`. |
| `POST /agents/:id/pause` / `resume` | `{}` | Blocks or allows new reservations for the mission and its children. Unlike `close_mission`, it is reversible and releases nothing. |

The wallet enforces the budget including fees, the merchant and the resource. The per-bill cap, approval threshold, renewal, vendor list and EUR figures are stored as the owner typed them and are **not** enforced. Child agents share the owner's wallet, so `walletAddress` is the master address and `mandateUtxo` is empty.

The server answers only loopback host names. State changes require an `Origin` listed in `KASPATURBO_UI_ORIGIN` (default `http://localhost:3100,http://127.0.0.1:3100`) and a JSON body, which forces a CORS preflight. A local process that can forge headers has the same power as the owner CLI.

The separate-Codex TN10 demo gives the manager only `launch_researcher({task})`. This delegates the fixed 3-TKAS allocation and starts a child Codex process. The child receives `wallet_status`, `quote` and `purchase_report({quoteId})`. Its session, purchase identifier, merchant and report price are bound by the adapter. The manager receives the researcher's answer, tool trace, transaction ID and remaining balance. [Run it](GETTING_STARTED.md#run-a-real-codex-researcher-on-tn10)
