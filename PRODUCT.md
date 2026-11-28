# Product scope

KaspaTurbo is for someone working in Codex or Claude Code who needs a paid API to finish a task. The owner authorizes a mission, receives the purchased data in chat and can inspect exactly what the merchant charged.

## Intended experience

1. Create a KaspaTurbo account, set up a local TN10 wallet, fund it with test tokens and pair an MCP client.
2. Give the assistant a task. Review the proposed resource, origin, recipient, network and fee-inclusive cap in the wallet. Pairing grants permission to propose a mission. The owner authorizes spending separately.
3. The agent checks available sources first. If it needs more information, it gets a quote and submits the purchase. A mission may finish with zero spend.
4. The wallet reserves the amount, signs within the mandate and tracks settlement and delivery. The agent cites the purchased data in the result.
5. The owner can stop new purchases. The dashboard shows what each agent spent, which funds are reserved and what remains. Reconcile in-flight transactions before releasing funds.

## Delivery order

Start with one assistant, one merchant, one x402 exact payment and one visible refusal. Once that works, add a child mandate. Delegating 3 out of 10 leaves 7 available to the parent. The child inherits a subset of the parent's permissions and can return its unused funds. The second client and covenant experiment depend on the outcome of the first payment test.

**Product question.** Is the result worth the effort of funding a wallet? Run two missions on the same beta feedback and see whether one purchase supports both deliverables. Merchant integration, fiat conversion and social publishing belong to other products.
