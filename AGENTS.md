# Instructions for coding agents

Verify claims, challenge assumptions and document observed limits. Prefer reproducible results to optimistic estimates. Write project documentation, diagrams, UI copy and contributor-facing messages in English.

1. Read the [README](README.md) and [product scope](PRODUCT.md). Identify the first open task in the [plan](IMPLEMENTATION_PLAN.md) that fits the user's request. The user's explicit instructions define the scope of the session.
2. For wallet and MCP changes, read the [architecture](ARCHITECTURE.md) and [contracts](API_CONTRACTS.md). Update affected examples and callers when a schema, state or limit changes.
3. Use TN10 and a dedicated test signer for the hackathon. Keep keys, seed phrases, pairing codes, session tokens and raw customer data out of the repository, prompts, logs and MCP responses. Inspect files before publishing.
4. Calculate amounts in integer sompis and include network fees in the cap. The wallet authenticates the mandate and checks the recipient, resource and final transaction before signing. The model chooses tasks and tools.
5. Keep reservations consistent across concurrent requests, connection loss and restarts. Test a successful purchase, an over-budget quote, a repeated request and an unknown network outcome.
6. Verify SDK and protocol versions against their documentation before integration. Record the command, network, version and observed result in [Getting started](GETTING_STARTED.md). Identify simulations, public reads, payments and deliveries separately.
7. Mark a milestone complete after its acceptance test passes. A covenant restriction needs network evidence for the specific rule. At handoff, state what works, how to reproduce it and the next blocker.
