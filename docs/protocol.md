# Provenance protocol

SourceZero binds a buyer, task, provider, canonical source URL, declared content digest, quoted price (integer atomic units), nonce and expiration into a versioned Ed25519-signed receipt. The local gate checks a trusted provider key, scope, replay, duplicate fingerprint and budget before accepting a purchase. Acceptance is not a payment.

The fingerprint identifies an exact declared source version, not semantic equivalence. Providers can lie about URLs or content hashes. A signature authenticates the claim, not its truth. Distinct analytical services are outside this raw-information prototype. No private keys should be stored in this repository. The local gate is in-memory and must not be treated as production settlement.

## Validation

Run with Node 22.18+ using `npm ci --ignore-scripts` and `npm test`. Native Node TypeScript stripping is used. The latest recorded local run passed 22 core tests, including receipt authentication, scope, replay, budget and duplicate-source checks. ENS discovery, live model inference and EVM settlement are integrated; see [identity](identity.md), [inference](inference.md) and [settlement](settlement.md).

[Internal request #1](https://github.com/solomontom212-cell/sourcezero/issues/1) demonstrates actual public data snapshots and duplicate-source rejection before testnet payment. Independent provider participation and external revenue remain unverified.
