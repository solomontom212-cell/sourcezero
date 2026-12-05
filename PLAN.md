# SourceZero — Development plan and milestone record

**Prepared retrospectively on December 5, 2026, during ETHGlobal Agentic Markets.** This reconstructs the implementation sequence from repository commits, test results and recorded demonstrations. It is not a claim that this file existed before implementation.

## Objective

Build a source-aware payment protocol that lets an AI agent buy information within a bounded budget without purchasing the same declared source version twice. Demonstrate the flow using public Hedera Testnet data, ENSv2 provider discovery, signed receipts, deterministic spending controls, Hedera settlement and auditable evidence.

## Implementation sequence

Dates are UTC; commit references point to implementation checkpoints, not necessarily the first time a design was discussed.

| Milestone | Checkpoint | Status and evidence |
| --- | --- | --- |
| 1. Provenance and purchase gate | [Dec 3, core implementation](https://github.com/solomontom212-cell/sourcezero/commit/4f40dcfd733ab52dccd91e188d9a06fe70151e89) | Implemented canonical source URLs, exact-version fingerprints, signed receipts, scope, replay, duplicate and budget checks. |
| 2. Settlement | [Dec 3, contract](https://github.com/solomontom212-cell/sourcezero/commit/f67892769713bc2ad71aab8ac3d96422b64edf77); [testnet evidence](https://github.com/solomontom212-cell/sourcezero/commit/26b50517d3a13c27338e5df888b6a42c6d2da253) | Deployed task-scoped Hedera settlement; contract tests previously passed; demonstrated successful settlement and audit events. |
| 3. Identity and agent | [Dec 3, ENS resolver](https://github.com/solomontom212-cell/sourcezero/commit/8ab35e0d429b3088ab9b4e8a73ca031946a79f90); [live agent](https://github.com/solomontom212-cell/sourcezero/commit/4c2982c28782b50554c4ee623e039b3f0bc41bf6) | Live ENSv2 resolution, signed provider key bindings and Groq inference integrated with deterministic validation. |
| 4. Public product | [Dec 4, deployment](https://github.com/solomontom212-cell/sourcezero/commit/7bff2a79b0beb7686df3d9716f57d85f29b10948); [customer requests](https://github.com/solomontom212-cell/sourcezero/commit/9a5f237ae3df3547e5bc27a72686e7dc82f4d4c9); [multi-page workspace](https://github.com/solomontom212-cell/sourcezero/commit/9ca902377fb0e7136a8726a67a2c890fa23dc1f6) | Public GitHub Pages application; GitHub issue intake; operator-triggered information delivery; internal request #1 and external sponsored request #3 fulfilled. |
| 5. External testing | [Dec 5, collaboration evidence](docs/evidence/shopper-collaboration.md) | Two paid Shopper fixture tests with separate customer wallet; external tester confirmed four SourceZero settlement transactions and audit events for request #3. Not a code or agent audit. |
| 6. Paid pilot and accounting | [Dec 5, payment tests](https://github.com/solomontom212-cell/sourcezero/commit/9a443b3f1925893785be1f3d57f9bbe02b3a70c6); [runner](https://github.com/solomontom212-cell/sourcezero/commit/00841b4eb2cfcd98d38f3eec9a359e36a4e7f452); [ledger](https://github.com/solomontom212-cell/sourcezero/commit/d76590e8d0eab579be559a27b0d2229826bfd514) | Payment verification implemented and tested with mocks; paid runner syntax checked; economic reconciliation and public snapshot demonstrated. Live paid customer execution and delivery demonstrated in [request #5](docs/evidence/paid-pilot.md); 1 testnet HBAR earned with operator-confirmed payer independence. |

The repository's initial commit is [be42955c](https://github.com/solomontom212-cell/sourcezero/commit/be42955cb5cb6a1584afc3368d161cfb670fcd74), dated December 3, 2026 at 17:24:03 UTC. The commit history supports this sequence but does not establish eligibility independently of the event rules.

## Validation gates and evidence

- Latest recorded December 5 local run: 33/33 Node tests, including 11 payment verification tests. Eight Solidity tests previously passed; not rerun in that latest Node session.
- Syntax checks passed for agent-live.ts, ledger.ts and verify-payment.ts after stripping TypeScript annotations.
- Latest dependency audit: eight low-severity findings in the elliptic dependency chain; no reported moderate, high or critical findings. No forced SDK downgrade; dedicated testnet keys only.
- [External request #3](https://github.com/solomontom212-cell/sourcezero/issues/3) and [verification update](https://github.com/solomontom212-cell/sourcezero/issues/3#issuecomment-7437757457).
- [Application](https://solomontom212-cell.github.io/sourcezero/) and [economic ledger snapshot](https://solomontom212-cell.github.io/sourcezero/ledger.html).
- [Hedera HCS topic](https://hashscan.io/testnet/topic/0.0.11717668) and [ENS identity](https://sepolia.explorer.ens.domains/sourcezero.eth).

## Remaining before submission

- [ ] Confirm team registration, event build window and applicable prize requirements.
- [x] Complete the first paid testnet pilot: verify payment, execute settlement, deliver results and record operator confirmation of independent funding. Direct per-task fee attribution validated with zero unresolved checks in the reviewed scope.
- [x] Refresh the economic snapshot source and evidence with request #5's reconciled results.
- [ ] Deploy and visually verify the refreshed ledger page.
- [ ] Prepare a human-narrated demonstration and project submission with accurate technical claims and attribution.
- [ ] Submit through the event dashboard and participate in finalist judging if selected.

## After the hackathon

Prioritize feedback-driven improvements: automated request intake and delivery, a documented developer API, independent provider onboarding, durable purchase and payment reconciliation, failure recovery and independent security review. Semantic duplicate detection and stronger content verification are separate research problems. No production deployment or mainnet funds until appropriate security and operational controls are established.

See [architecture decisions](docs/architecture-decisions.md) and [development attribution](docs/submission-disclosure.md). This record and its proposed follow-up are not evidence that pending items have been completed.
