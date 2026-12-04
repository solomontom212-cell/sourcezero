# ENSv2 discovery

Read the name via viem's canonical Universal Resolver on Sepolia. The five SourceZero-specific records provide a testnet settlement route and audit topic; no fallback addresses are embedded in the resolver. Reject incomplete records and other settlement networks. The read-only CLI checks for settlement bytecode and the topic on Hedera Testnet.

Install pinned dependencies with `npm ci --ignore-scripts`, then run `node --experimental-strip-types scripts/resolve-ens.ts sourcezero.eth`. Optionally set SEPOLIA_RPC_URL to a trusted Sepolia endpoint; no signing key needed.

## Live validation

The founder registered sourcezero.eth and its permissioned registry on Sepolia, published the route records, and created research.sourcezero.eth and data.sourcezero.eth. Live CLI resolution returned the expected Hedera chain ID, settlement bytecode presence and audit topic presence. Both provider subnames subsequently returned successful payment-key proof verification. The integrated testnet runner uses these identities during purchase planning and settlement.

[ENS explorer](https://sepolia.explorer.ens.domains/sourcezero.eth) · [Provider setup](provider-setup.md) · [Completed internal request](https://github.com/solomontom212-cell/sourcezero/issues/1).

Published records are claims by the name controller. Provider proofs establish a cryptographic key binding, not legal identity, independent business ownership or truth of provenance. Resolver bytecode presence alone does not prove contract correctness or control of every published address. Standard agent endpoint records and further trust validation remain outside the demonstrated flow. Unit tests use mock readers in addition to separate live CLI checks.
