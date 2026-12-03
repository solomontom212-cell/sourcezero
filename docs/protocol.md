# Milestone 1: local provenance prototype

SourceZero binds a buyer, task, provider, canonical source URL, declared content digest, quoted price (integer atomic units), nonce and expiration into a versioned Ed25519-signed receipt. The local gate checks a trusted provider key, scope, replay, duplicate fingerprint and budget before accepting a purchase. Acceptance is not a payment.

The fingerprint identifies an exact declared source version, not semantic equivalence. Providers can lie about URLs or content hashes. A signature authenticates the claim, not its truth. Distinct analytical services are outside this raw-information prototype. No private keys are stored in this repository. The local gate is in-memory and must not be treated as production settlement.

Run with Node 22.18+ using npm test. Native Node TypeScript stripping is used to avoid dependencies in this initial stage; static type checking and EVM-compatible signatures will be evaluated before contract integration. Hedera settlement, ENS resolution, runtime AI and external revenue are not implemented yet.

AI assistance: ChatGPT drafted the initial protocol implementation, tests and documentation in collaboration with the project founder. Review and disclose subsequent contributions accurately.
