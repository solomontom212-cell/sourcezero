# Hedera settlement

The agent funds a task with a bounded native-token budget. Providers sign EVM quotes scoped to the buyer, chain, contract, task, source fingerprint, receipt digest, amount, nonce and expiry. Settlement checks scope, signature, replay, balance and duplicate fingerprint before transferring funds. The agent can close the task and recover the unused budget. Events record successful payments. Reverted transactions are not successful payment events.

The Ed25519 receipt is off-chain. The secp256k1 quote binds its digest to the payment; the contract does not itself validate the Ed25519 signature or the truth of provenance. The integrated adapter validates the receipt and provider binding before creating a settlement quote.

## Deployment and validation

- Network: Hedera Testnet, chain ID 296.
- Contract: [0x81FfC3Fd117641cE8320D85b516198DF06E98B25](https://hashscan.io/testnet/contract/0x81FfC3Fd117641cE8320D85b516198DF06E98B25).
- [HCS audit topic 0.0.11717668](https://hashscan.io/testnet/topic/0.0.11717668).
- Contract tests previously passed; run `forge test` to reproduce. The EVM target is Paris.
- The integrated runner has demonstrated task opening, provider payments, duplicate rejection before broadcast, HCS audit submissions and task closure. See [request #1](https://github.com/solomontom212-cell/sourcezero/issues/1) and [smoke test](testnet-smoke.md).

Solidity amounts use tinybars; relay transaction value uses 18-decimal weibars (multiply tinybars by 10^10). Do not assume Ethereum wei units inside the contract.

All demonstrated payments were sponsored testnet activity. Refund estimates are not independently reconciled; HCS records are audit claims rather than independent payment receipts. External revenue, production deployment and independent security audit remain outstanding. Do not use real funds.
