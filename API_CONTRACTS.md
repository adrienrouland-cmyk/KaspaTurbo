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

The separate-Codex TN10 demo gives the manager only `launch_researcher({task})`. This delegates the fixed 3-TKAS allocation and starts a child Codex process. The child receives `wallet_status`, `quote` and `purchase_report({quoteId})`. Its session, purchase identifier, merchant and report price are bound by the adapter. The manager receives the researcher's answer, tool trace, transaction ID and remaining balance. [Run it](GETTING_STARTED.md#run-a-real-codex-researcher-on-tn10)
