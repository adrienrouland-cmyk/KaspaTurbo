# Proposed MCP contracts

The wallet derives the client and mandate from the authenticated session. Approval in the owner's view binds that session to a budget, TN10 and the permitted merchants.

| Tool | Input | Output |
|---|---|---|
| `wallet_status` | None | Network, cap, available, reserved, spent and mandate status |
| `quote` | Allowed resource and request parameters | Quote ID, resource, network, recipient, price, fee ceiling and expiry |
| `purchase` | Quote ID and stable purchase ID | Settlement status, delivery status, receipt and result reference |
| `purchase_status` | Purchase ID | Latest reconciled status and result available to this mandate |

Example purchase request after receiving a quote:

```json
{"quoteId":"q-demo-1","purchaseId":"mission-1-summary-1"}
```

A merchant price of 200,000,000 sompis plus a fee of 100,000 sompis gives a debit of 200,100,000 sompis. Encode each monetary JSON field as a string. At signing time the wallet verifies the actual price, fee ceiling and recipient.

**Retries.** Repeating a request in the same session with the same ID returns the existing attempt. Reusing that ID with a different request yields a conflict. Reject an expired quote, an over-budget payment or an unauthorized recipient before signing. An unknown broadcast outcome keeps the reservation open. If delivery is interrupted after settlement, report “paid, awaiting delivery.” Resume the same purchase to retrieve the result.

**Delegation.** A child session receives a budget and derived permissions at creation. The parent can delegate only its available balance. The wallet validates the parent’s rights for each delegation.
