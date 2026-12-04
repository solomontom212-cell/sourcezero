# Provider identity and purchase planning

After installing pinned dependencies with `npm ci --ignore-scripts`, run `node --experimental-strip-types scripts/generate-providers.ts` once for a new setup. It generates two independent test-only EVM and Ed25519 keypairs and prints four public records per existing ENS subname. Secrets stay in the local gitignored .env.providers.json file. This file is not encrypted; restrict local access, keep it out of cloud sync and never reuse these keys for mainnet. Do not regenerate after publishing.

Set only the printed public records on the appropriate Sepolia subname. Run `node --experimental-strip-types scripts/resolve-providers.ts` to read those records and verify the EVM signature over name, network, address, role and receipt key. The proof establishes a signed key-binding claim, not legal identity or independent ownership of the provider business. Verify provider accounts and key bindings before payments.

The local purchasing planner takes advisory offer IDs from a model or another ranking policy. It verifies signed receipts, picks the cheapest valid offer for each selected exact source fingerprint, checks replay/scope/budget and generates settlement quotes. The planner itself does not call a model or submit payments; the integrated agent runner performs those steps. Model choices cannot override the gate. No semantic deduplication or truth verification.

## Validation

Live ENS resolution and proof checks succeeded for both configured provider identities. The testnet provider activation workflow succeeded. The integrated runner has completed testnet provider payments, including a duplicate-source rejection in [request #1](https://github.com/solomontom212-cell/sourcezero/issues/1). Unit tests cover deterministic planning and mocked proof verification; separate live runs exercise actual resolution and settlement.

The two providers are internally configured demonstration identities, not independent vendors.
