# Reconciliation vectors

All currency amounts below are UAH minor units. USDC atomic units use scale 7. B for 1,000,000,000 USDC atomic units at 39.90 is 399,000 UAH minor. One value is rounded at the leg boundary using ties away from zero. Output totals sum exact minor units.

| Test | A | B | G | F | N | A-B | B-G | G-F-N | A-N |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| T-026 sample match | 400000 | 399000 | 400000 | 0 | 400000 | 1000 | -1000 | 0 | 0 |
| T-026 sample shortfall | 400000 | 399000 | 390000 | 5000 | 375000 | 1000 | 9000 | 10000 | 25000 |
| T-026 corrected fee | 400000 | 399000 | 390000 | 15000 | 375000 | 1000 | 9000 | 0 | 25000 |
| T-027 stale quote | 400000 | null | 390000 | 5000 | 375000 | null | null | 10000 | 25000 |
| T-027 unknown fee | 400000 | 399000 | 390000 | null | 375000 | 1000 | 9000 | null | 25000 |
| T-028 no cash-out | 400000 | null | null | null | null | null | null | null | null |
| T-028 conflict | 400000 | 399000 | 390000 | 5000 | null | 1000 | 9000 | null | null |
| T-029 overage | 400000 | 399000 | 410000 | 0 | 410000 | 1000 | -11000 | 0 | -10000 |

For T-030 half-cent test, 10,000,000 atoms at 1.005 UAH yields 101 minor units. At 1.0049 it yields 100. Unsupported network, failed transaction, wrong issuer and amount mismatch never count as verified settlement. A current synthetic fixture can have verified fixture chain data internally and remains visibly synthetic in the demo.

A closed-with-exceptions report for the base dataset contains 1,200,000 approved minor units, 775,000 corroborated delivered, 25,000 known positive exposure for unresolved rows, 2 open rows, and 1 open row without a quantifiable amount. The unmatched 400,000 obligation remains separately countable as approved exposure and is not treated as zero delivered. A documented fee correction leaves the gap from approval to actual unchanged. Any reviewer-approved policy tolerance and evidence still governs whether the case is resolved.
