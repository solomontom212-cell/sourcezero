# Milestone 2: settlement prototype

The agent funds a task with a bounded native-token budget. Providers sign EVM quotes scoped to the buyer, chain, contract, task, source fingerprint, receipt digest, amount, nonce and expiry. Settlement checks scope, signature, replay, balance and duplicate fingerprint before transferring funds. The agent can close the task and recover the unused budget. Events record successful payments. Reverted transactions are not successful payment events.

The existing Ed25519 receipt is off-chain. The new secp256k1 quote binds its digest to the payment; the contract does not itself validate the Ed25519 signature or the truth of provenance. The agent must verify receipts and provider identity first. The adapter linking these layers is still pending.

Run local contract tests with forge test. The EVM target is Paris for conservative compatibility. Hedera Testnet chain ID is 296. Before deployment, confirm the native amount denomination used by Hedera Solidity versus its JSON-RPC relay (tinybars versus 18-decimal external amounts); do not assume Ethereum wei units in the contract. No mainnet deployment or real funds. No testnet transactions, HCS ledger, or external revenue have been verified at this stage.

AI assistance: ChatGPT drafted this contract and tests. Founder review and security verification remain necessary.
