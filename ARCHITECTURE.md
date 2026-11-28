# Target architecture

The target stack uses React for the dashboard, TypeScript for MCP and x402, Rust for the local wallet and signer, and SQLite for the journal. The first payment test must verify that the x402 client can obtain a proof from the Rust signer. The experimental covenant uses Argent compiled to SilverScript. [Architecture diagram](README.md#how-a-payment-works) · [Kaspa x402 SDK](https://kaspa-x402.org/)

| Component | Responsibility |
|---|---|
| Agent in chat | Decide whether information is worth buying and use the delivered content. |
| Owner dashboard | Pair a client, approve or revoke a mandate, and inspect its spending report. |
| MCP server | Resolve each authenticated session to its permissions and expose the mandate's tools. |
| Local wallet and signer | Validate the quote and outputs, reserve funds and fees, sign, broadcast and reconcile. |
| SQLite journal | Record the mandate, quote, attempt, transaction ID, delivery state and reusable result. |
| Merchant | Advertise a price and recipient via x402 and deliver the result after payment. |

## Budgets and transactions

One KAS equals 100,000,000 sompis. Use integers internally and serialize monetary values as decimal strings. Atomically reserve the price and allowed fees before signing. Check the final debit when constructing the transaction. Change returns to the wallet. Coordinate UTXO reservations across missions that draw on the same funds.

For each root mission, the initial budget equals the sum of available parent and child funds, pending purchase reservations, settled merchant charges and fees, and funds returned outside the mission. Delegation moves available funds between agents. Closing a mission releases only reconciled funds.

Save the purchase ID and recovery data before broadcasting. If the response is lost, resume the same attempt and reconcile its transaction ID. Track settlement acceptance and merchant delivery separately. Each receipt includes the network, transaction ID, output, price, fee and delivery status.

## Guarantees to verify

The MVP targets enforcement by the local wallet. Before claiming on-chain enforcement, demonstrate an allowed transfer and a script-rejected transfer. Check that the restriction carries over to change and works with the chosen x402 purchase. [Kaspa covenant state](https://docs.kaspa.org/programmability/covenant-state)

### Implemented signing boundaries

The local TypeScript process owns the SQLite mission and order transactions. Its exact funding provider passes a constrained intent to the native Rust signer. Rust derives the receive key, constructs the single-input transaction, fixes the fee and directs change back to that key. TypeScript checks the final outputs and atomically persists the signed x402 artifact before disclosing it. Only a transaction observed as accepted can settle a reservation. Requests with an unknown outcome retain their reservation.

Child sessions share the owner's encrypted wallet. The Argent experiment separately locks three test KAS in a contract output and enforces the merchant commitment, agent signature, successor policy and fee limit in script. [Public TN10 evidence](GETTING_STARTED.md#verify-the-research-covenant)

The marketing demo uses two independent Codex CLI processes. The manager's MCP adapter starts the researcher with a separate MCP configuration and child session. Only the researcher has the report purchase tool. The TN10 transaction records the shared wallet's payment to the merchant. The Codex traces and wallet journal establish which agent requested it.
