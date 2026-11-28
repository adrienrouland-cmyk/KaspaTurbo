# Hackathon implementation plan

Record the reproduction command and result for each milestone in [Getting started](GETTING_STARTED.md).

| Priority | Deliverable | Acceptance test |
|---|---|---|
| [x] P0 | Create and reopen a TN10 wallet without stdin | Separate processes return the same address. [Evidence and commands](GETTING_STARTED.md#rust-tn10-wallet-without-interactive-input) |
| [x] P0 | Command-line TN10 purchase from an x402 exact service | Obtain a quote on the correct network, an accepted transaction ID, an output to the correct recipient and delivered content for the same purchase. |
| [x] P0 | Local wallet and owner-approved spending mandate | A purchase including fees fits the cap. The same quote with a lower cap is refused before signing. |
| [x] P0 | Transaction journal and recovery | Two concurrent purchases stay within budget. After interruption and restart, the same purchase ID recovers the transaction ID and delivery without a second debit. |
| [ ] P0 | First MCP client, approval screen and receipt | Pair a client from a real chat, authorize a mission, receive the result and stop new purchases. |
| [ ] P0 | Repeatable demo | Reuse the report, replay a refusal and distinguish spend, fees, available balance and simulated evidence on screen. |
| [x] P0 | Separate Codex researcher pays on TN10 | Parent calls only the launch tool. A second Codex session uses the child purchase tool, the merchant delivers the report and replay preserves one debit. [Command and evidence](GETTING_STARTED.md#run-a-real-codex-researcher-on-tn10) |
| [x] P1 | One child mandate | Delegate 3 out of 10, spend 1.20 including fees, refuse a further child purchase of 2 and reclaim 1.80. |
| [x] P1 | Covenant or second client, depending on the first test | Prove the restriction on the network or reproduce the same mission in a second assistant. |

For a two-person start, one developer verifies the TN10 purchase while the other prepares business-rule tests with sample quotes. Agree on a receipt format before building the screens.
