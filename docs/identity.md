# ENSv2 discovery
Read the name via viem's canonical Universal Resolver on Sepolia. The five SourceZero-specific records provide a testnet settlement route and audit topic; no fallback addresses are embedded in the resolver. Reject incomplete records and other settlement networks. The read-only CLI checks for settlement bytecode and the topic on Hedera Testnet.

Run npm install --no-save --ignore-scripts --no-package-lock viem@2.58.4, then node --experimental-strip-types scripts/resolve-ens.ts sourcezero.eth. Optionally set SEPOLIA_RPC_URL to a trusted Sepolia endpoint; no signing key needed.

Published records are claims by the name controller, not proof that the controller owns the Hedera account or that the contract implements our expected logic. Proof of cross-chain key control, trusted contract verification, provider subnames, standard agent endpoint records, and autonomous execution remain pending. Do not send payments based solely on this resolver. Unit tests use mock readers; a separate live CLI run is necessary.

AI assistance: ChatGPT drafted the read-only resolver, tests and CLI.