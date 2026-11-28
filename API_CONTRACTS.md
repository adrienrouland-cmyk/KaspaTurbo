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
