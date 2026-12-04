# Live model inference

SourceZero uses Groq's OpenAI-compatible chat completions endpoint with openai/gpt-oss-20b. Create a dedicated API key and use the repository Actions secret GROQ_API_KEY for the manual smoke workflow. For local runs, supply the key through a temporary environment variable; never commit or print it.

Model output is advisory, validated against known IDs and passed through the deterministic provenance and budget gate. There is no fallback to simulated inference on failure. The AI smoke workflow uses synthetic public offer metadata, has no wallet keys or signing permissions, and does not produce payments or revenue. The integrated runner separately resolves provider identities, builds signed offers and supports testnet execution.

## Validation and usage

- Live inference workflow succeeded using Groq.
- The latest recorded local run passed 22 core tests, including inference-output validation with mocked HTTP responses.
- `node --experimental-strip-types scripts/agent-live.ts` previews an internal purchasing plan.
- `node --experimental-strip-types scripts/agent-live.ts --request 1` is the customer-preview command pattern (use an open request number instead of the now-closed request 1).
- The integrated runner demonstrated actual testnet settlement and HCS records in [completed request #1](https://github.com/solomontom212-cell/sourcezero/issues/1).

Execution requires dedicated testnet credentials and an explicit --execute flag. Do not retry automatically after a broadcast. Customer requests are public and sent to the model service; do not include secrets or personal information. Model recommendations do not prove relevance, truth or source ownership. External revenue remains unverified.
