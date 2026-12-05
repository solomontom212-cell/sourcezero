# SourceZero

Source-aware payment and provenance protocol for autonomous AI agents. SourceZero helps agents identify exact duplicate information sources, validate provider receipts and settle selected purchases within a bounded budget.

[Launch application](https://solomontom212-cell.github.io/sourcezero/) · [ENS identity](https://sepolia.explorer.ens.domains/sourcezero.eth) · [HCS audit topic](https://hashscan.io/testnet/topic/0.0.11717668)

## Implementation status — December 5, 2026

- Core provenance and purchase planning implemented; latest recorded local run passed 33/33 Node tests (22 existing tests and 11 payment-verification tests).
- Settlement contract deployed on Hedera Testnet (chain ID 296); contract tests previously passed.
- Live ENSv2 resolution and provider proof verification demonstrated for research.sourcezero.eth and data.sourcezero.eth.
- Live Groq inference (openai/gpt-oss-20b) integrated with deterministic validation and budget enforcement.
- Integrated testnet payments, duplicate-source rejection, HCS audit events and task closure demonstrated.
- Public multi-page application with operator-processed information requests and audit evidence.
- External sponsored request #3 completed; Shopper independently checked the four settlement transactions and audit topic, not the code or agent.
- Paid-request verification and live paid execution demonstrated in [request #5](docs/evidence/paid-pilot.md): 1 testnet HBAR received for delivered information, with payer independence attested by the operator.
- Read-only economic reconciliation and a dated [public ledger snapshot](https://solomontom212-cell.github.io/sourcezero/ledger.html) are available.

[Completed internal request #1](https://github.com/solomontom212-cell/sourcezero/issues/1) documents public data retrieval and 90,000 tinybars in reported confirmed provider payments from a 100,000 tinybar sponsored testnet budget. The expected refund is 10,000 tinybars before network fees; it has not been independently reconciled.

## Documentation

- [Retrospective development plan](PLAN.md)
- [Architecture decisions](docs/architecture-decisions.md)
- [Shopper collaboration and settlement verification](docs/evidence/shopper-collaboration.md)

- [Provenance protocol](docs/protocol.md)
- [Settlement](docs/settlement.md)
- [ENS identity](docs/identity.md)
- [Provider setup](docs/provider-setup.md)
- [AI inference](docs/inference.md)
- [Testnet smoke test](docs/testnet-smoke.md)

## Development and validation

Install the pinned dependencies with `npm ci --ignore-scripts` and run `npm test` (Node.js 22.18+). Contract tests use `forge test`. Use dedicated testnet credentials only.

## Limitations

This is a tested hackathon prototype, not an independently audited production service. Providers are internally configured; customer requests are public and operator-processed. One external paid testnet pilot has been delivered; real-money revenue, independent provider participation and complete historical economic accounting have not been demonstrated. The reviewed ledger covers a limited transaction scope. Eight low-severity dependency findings remained in the last recorded audit, with no reported high or critical findings. Never use mainnet funds or production signing keys.
