# Milestone 2D: testnet settlement smoke test

Deployed contract: 0x81FfC3Fd117641cE8320D85b516198DF06E98B25 (Hedera testnet, chain 296).
Deployment tx: 0x95db041895cfe7cd99fb947cdf7454d35f42ced278325af9338cb74ad8beacab.

The adapter validates the Ed25519 receipt against a trusted provider-to-EVM-key binding and creates a contract quote. In the smoke test the bindings and two ephemeral provider keys are controlled by the builder, not ENS or independent counterparties. The providers' keys are deliberately disposable, used only for tiny testnet payments. Never use this process for mainnet funds. Solidity amounts use tinybars; relay transaction value uses weibars (multiply by 10^10). The agent funds 0.01 test HBAR and pays 0.001 test HBAR for one source. The duplicate quote must fail simulation with the Duplicate custom error, which is not a mined revert. Unused task budget is refunded. HCS records clearly labeled internal test evidence, not sales, actual external revenue, or a complete operating-cost ledger. Gas and HCS transaction fees are additional testnet costs.

Manual workflow only. Use the previously configured dedicated testnet secret. Review workflow and dependencies before dispatch. No new secrets. If a run fails after opening a task, inspect the logs and on-chain state before retrying; the script attempts a refund on exit. Test data and decisions are deterministic fixtures, not autonomous AI. This is an incremental integration prototype, not a security audit.

## Recorded outcome

The initial Hedera smoke workflow succeeded. Subsequent integrated runs exercised live Groq inference, ENS provider verification and customer-data purchasing. See [completed request #1](https://github.com/solomontom212-cell/sourcezero/issues/1) and the [public HCS audit topic](https://hashscan.io/testnet/topic/0.0.11717668). The initial smoke workflow remains a deterministic fixture, distinct from the later autonomous agent runs. No independent security audit or external revenue is established by these tests.
