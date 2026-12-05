# Paid pilot — request #5 (December 5, 2026)

SourceZero received 1 testnet HBAR for a supported customer information request and delivered the requested Hedera Testnet supply and exchange-rate snapshots.

## Evidence

- [Customer request and delivered results](https://github.com/solomontom212-cell/sourcezero/issues/5#issuecomment-7438764265); issue closed as completed.
- [Customer payment](https://hashscan.io/testnet/transaction/0.0.11729976-1796474650-410861190), from 0.0.11729976 to agent 0.0.11699006; memo `sourcezero:request:5`.
- The payment verifier confirmed the exact amount, memo, payer, recipient and timing. The customer paid her own network fee of 225,962 tinybars.
- The operator confirms the customer independently controlled and funded her testnet account; SourceZero did not fund her. This is an operator attestation, not an independent investigation of wallet ownership.
- Successful live execution returned CUSTOMER_RESULT, with two selected offers, one rejected duplicate, two provider payments, a contract-event-confirmed refund and six HCS audit submissions.
- [HCS topic](https://hashscan.io/testnet/topic/0.0.11717668); settlement task `0x89e291bb76948792cebe40ed66dbc4b77d873c4c1c82f1e4d7d46e864e21e49d`.
- Earlier execution attempts failed in preliminary checks; the diagnosed Hedera chain ID RPC failure was addressed with bounded read-only RPC retries. Signing/broadcast retries remained disabled. The pre-execution contract state was unopened.

## Recorded economics

The December 5 local reconciliation returned four tasks and zero unresolved checks in its limited scope. The updated ledger was run successfully on December 5 and directly attributed the paid task's network fees to its HCS and contract transactions. This confirmed the earlier incremental estimate exactly. The summary reported four tasks, 100,000,000 tinybars of earned external revenue and zero unresolved checks within the reconciled scope.

| Category | Tinybars | Testnet HBAR |
| --- | ---: | ---: |
| Earned testnet service revenue | 100000000 | 1.00000000 |
| Provider payments for request #5 | 90000 | 0.00090000 |
| Directly reconciled task network fees | 68022626 | 0.68022626 |
| Recorded task surplus | 31887374 | 0.31887374 |
| All four tasks' provider payment audit claims | 300000 | 0.00300000 |
| All four tasks' reconciled agent network fees | 234389711 | 2.34389711 |
| Agent recorded net result | -134689711 | -1.34689711 |
| Separate project Shopper testing costs | 200000000 | 2.00000000 |
| Combined recorded project net result | -334689711 | -3.34689711 |

The task deposit of 100,000 tinybars and returned 10,000 tinybars are principal, not revenue or additional expenses. Both provider purchases used the internally configured data provider. The customer payment is a testnet pilot payment for delivered work, not evidence of commercial willingness to pay real money. The task surplus excludes unobserved failed/setup transactions and off-chain costs; it is not a claim of full business profitability. The broader recorded activity remains negative. Shopper's two arranged tests are separate project expenses, not agent-wallet expenses.

The public ledger source has been refreshed with the validated direct per-task accounting; GitHub Pages deployment and visual confirmation are separate steps. No prize qualification or independent security audit is claimed.
