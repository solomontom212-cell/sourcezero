# SourceZero — Architecture decisions

**Retrospective decision record, December 5, 2026.** Describes the implemented prototype and rationale reconstructed from the code, technical documentation and validation history.

## System flow

1. A customer submits a supported public information request through the application, which opens a GitHub issue. An operator triggers the runner.
2. The runner resolves the SourceZero identity and provider subnames through ENSv2 on Sepolia, verifies provider key bindings and confirms the pinned Hedera settlement route.
3. The runner fetches snapshots from the fixed Hedera mirror-node catalog and constructs signed offers from the two configured provider identities.
4. Groq ranks offers. The deterministic purchase gate checks scope, signatures, exact-source duplicates, replay and budget; the model has no direct signing authority.
5. With explicit execution authorization, the agent opens a bounded Hedera Testnet settlement task, submits provider-signed EVM quotes, checks payment events and closes the task to recover unused principal.
6. HCS records audit claims; the operator delivers the result and transaction references. The public dashboard shows audit data and a dated economic snapshot.

## ADR 01 — Exact source-version fingerprints

**Decision:** Canonical source URL plus declared content digest, supported by Ed25519-signed, scoped receipts. Use deterministic checks rather than letting an LLM decide whether a payment is safe.

**Rationale:** Exact-version identity is reproducible and inexpensive to check, allowing duplicate offers for the same source version to be compared. It does not require semantic similarity inference.

**Trade-off:** Identical meaning across different URLs, changed bytes and dishonest content claims are not solved by a signature or fingerprint. The live catalog uses actual public snapshots, but the configured providers are not independent data vendors.

**Implementation:** [Core](../src/provenance/core.ts), [planner](../src/agent/plan.ts), [protocol](protocol.md).

## ADR 02 — ENSv2 for provider discovery and routing

**Decision:** Use sourcezero.eth and its provider subnames on Sepolia; resolve published settlement route and signed provider payment-key bindings through the ENS Universal Resolver.

**Rationale:** Human-readable names allow discovery of published identity and route records without embedding a different provider endpoint for every buyer. Verify payment-key bindings before trusting the provider records. The live runner additionally pins the expected testnet route for safety.

**Trade-off:** ENS records depend on the name controller. A valid key-binding proof does not prove legal identity, independence, reputation or truthful source claims. Standard agent endpoint discovery and wider interoperability remain future work.

**Implementation:** [Resolver](../src/identity/resolve.ts), [provider proofs](../src/identity/provider.ts), [identity docs](identity.md).

## ADR 03 — Advisory AI, deterministic authority

**Decision:** Use live Groq inference with openai/gpt-oss-20b for relevance-based offer selection, then pass the selections through deterministic validation.

**Rationale:** Keep flexible language understanding separate from financial authority. The model cannot override signature checks, duplicates or task budget. Invalid inference fails closed rather than substituting simulated output.

**Trade-off:** Relevance is not guaranteed; the model can omit useful offers. Human review and the fixed supported catalog limit the current pilot. Public requests are passed to the model service and must not include secrets or personal data.

**Implementation:** [Inference](../src/agent/inference.ts), [runner](../scripts/agent-live.ts), [inference docs](inference.md).

## ADR 04 — Hedera task-scoped settlement

**Decision:** An EVM contract with task budgets, signed quotes, paid-source tracking, nonce replay protection and task closure. Use Hedera Testnet chain 296 and HCS for audit events.

**Rationale:** Keep spending bounded and enforce exact fingerprint uniqueness on-chain, even when a buyer attempts a duplicate settlement. Recover unused task principal on close. An EVM quote binds the off-chain receipt digest to the payment, but the contract does not validate the Ed25519 signature itself.

**Trade-off:** Multiple on-chain and HCS transactions incur network fees. Audit messages are claims and must be compared against actual transaction records. Contract balances and relay value use different denominations (tinybars and weibars). No production security audit is claimed.

**Implementation:** [Contract](../contracts/SourceZeroSettlement.sol), [quote adapter](../src/settlement/quote.ts), [settlement docs](settlement.md).

## ADR 05 — Public operator-mediated MVP

**Decision:** Static multi-page GitHub Pages frontend, bounded public GitHub issue intake, operator-triggered CLI execution and public evidence links. Signing credentials remain off the frontend and outside the repository.

**Rationale:** Demonstrate the complete protocol without introducing an unauthenticated public signing server, secret-bearing browser or unnecessary hosting complexity.

**Trade-off:** GitHub account required for request submission, requests are public, processing is not autonomous end-to-end, and a user reported roughly 12 hours to delivery. Supported sources are limited to testnet supply, exchange rate and the registered agent account.

**Implementation:** [Customer catalog](../src/agent/customer.ts), [request page](../dashboard/requests.html), [application](https://solomontom212-cell.github.io/sourcezero/).

## ADR 06 — Paid pilot and economic evidence

**Decision:** Direct, request-scoped Hedera Testnet native HBAR transfer, with a 1 HBAR experimental service fee, exact memo, payer, recipient, timestamp and amount verification before a paid run. Keep sponsored mode available and prevent re-opening an existing on-chain task.

**Rationale:** Reuse the deployed contract and distinguish verified receipts from earned revenue after delivery. Keep project testing expenses distinct from agent operational costs. Reconcile relay fees against agent balance movements and task principal, rather than assuming the relay is the economic payer.

**Trade-off:** Operator must independently establish payer ownership, request suitability and delivery. The paid flow was demonstrated in [request #5](evidence/paid-pilot.md), using a verified external testnet receipt with operator-attested payer independence. The ledger is a dated operator-reviewed snapshot covering the latest 100 HCS messages and two documented Shopper transfers, not full historical accounting or proof of profit. Shopper was tested through its standalone x402 client; SourceZero does not have a native x402 seller endpoint or integrated Shopper verification.

**Implementation:** [Payment verifier](../src/agent/payment.ts), [verification CLI](../scripts/verify-payment.ts), [ledger](../scripts/ledger.ts), [public ledger](https://solomontom212-cell.github.io/sourcezero/ledger.html).

## Trust boundaries and outstanding risks

- Internally configured providers are not independent businesses; signed claims are not truth guarantees.
- Testnet signing keys only. No secrets in public requests, source control or demo recordings.
- No automatic retry after an uncertain broadcast; inspect the chain and resolve manually.
- Eight low-severity dependency findings remain in the last recorded SourceZero audit. Automated tests and external settlement verification do not establish production security.
- Request #3's task principal and audit events were independently checked by the Shopper developer, not the source code or agent. See [collaboration evidence](evidence/shopper-collaboration.md).
- One external testnet service payment has been earned; commercial profitability is not established.

See the [retrospective plan](../PLAN.md) for milestone evidence and [submission disclosure](submission-disclosure.md) for AI-assisted development attribution.
