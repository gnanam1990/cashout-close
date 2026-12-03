# Record the product workflow · 2:50 target

Preflight the exact release candidate and current CMC key entitlement. Use a separate demo organization, two authenticated accounts, authorized recent public chain data or labeled testnet evidence, and clearly synthetic partner and receipt examples. Run the recording twice privately and verify playback and redact all identifying values. Record actual values on screen. The offline example numbers apply only to test mode.

| Time | Screen | Narration |
|---|---|---|
| 0:00–0:18 | Batch summary and goal | “A transfer can settle on-chain while finance still has to explain what the recipient got after conversion and fees. Cashout Close helps the team close that batch.” |
| 0:18–0:45 | Import and run | “I import an approved batch, the cash-out partner file and independent receipt metadata. The demo partner records are synthetic. The worker validates the Stellar records and keeps source coverage visible.” |
| 0:45–1:15 | CMC trace | “For this cash-out time, we request USDC to UAH from CoinMarketCap. Here's the endpoint and returned timestamps. CMC gives us a market benchmark, while the partner and receipt supply actual amounts.” Show sanitized actual request and response fields. |
| 1:15–1:48 | Row with residual and row with missing record | “Here is the disclosed fee and the amount we still can't explain. The other row has no cash-out record, so the system keeps its delivered amount unknown.” Show owner assignment. |
| 1:48–2:28 | Review, close, correction | “A second user signs off a close that lists the unresolved rows. An amended fee record comes in. We import it as a new version and run it again.” Show exact fee and unexplained difference changes while receipt amount remains the same. |
| 2:28–2:50 | Two immutable exports | “The new report links to the previous report. Both stay available and list the evidence coverage and open items.” Show original and corrected versions and redacted totals. |

Capture idempotency, forced stale state and restart elsewhere in the test evidence. Keep demo under three minutes. For a deployment that cannot use live CMC timestamps, follow the declared fallback and frame the actual proof mode precisely. Unverified external claims stay in pending evidence.
