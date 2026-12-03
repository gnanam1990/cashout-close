# Feasibility and gaps

## Verified facts

- The official event page and pricing, changelog and typed endpoint references were reachable on 2 December. Auth uses the CMC API key server-side. Startup documentation advertises a one-month historical conversion window, and the documentation says non-USD fiat conversion samples have five-minute specificity. Exact USDC/UAH support for the user's Startup account is still S01. [Conversion docs](https://coinmarketcap.com/api/documentation/pro-api-reference/tools/price-conversion-v2.md)
- A direct unauthenticated probe returned a successful USDC ID 3408 to UAH historical conversion using the documented keyless endpoint. Requested instant, base observation and UAH observation were all 2026-12-01T12:00:00Z. Response status was 0. This verifies public keyless response shape for one sample. Authenticated Startup account access remains S01. [Keyless documentation](https://coinmarketcap.com/api/documentation/pro-api-reference/keyless-public-api)
- Both official Horizon roots returned HTTP 200 with the expected network passphrase. Circle lists the classic USDC issuer specified in the digest. A selected historical transaction and normalized payment record must still be bound to a demo import in S02. [Public Horizon](https://horizon.stellar.org/) · [Testnet](https://horizon-testnet.stellar.org/) · [Circle](https://developers.circle.com/stablecoins/usdc-contract-addresses)
- Case studies support the operating model. Partner access, merchant fees, recipient experience outside the cited pilots, and willingness to purchase remain unverified. [Evidence](03-research-evidence.md)

## Gaps and resolution

| ID | Probe and pass condition | Next action on failure |
|---|---|---|
| S01 · Day 1 | Owner provides an authorized Startup key via secret management. Call key info, fiat map, asset map and timed USDC/UAH conversion for a recent public date. Confirm quote symbol, approved IDs, both timestamps, precision, status and credits. Capture a key-free evidence record. | Run fallback ladder below. Never infer actual cash delivery from any quote. |
| S02 · Day 1 | Find recent public Stellar classic USDC payment operations tied to a team-controlled demo account or otherwise specifically approved for replay and recording. Use known payer, receiver and operation ID, and verify chain evidence and observed timestamp. | Use explicitly labeled authorized Stellar testnet data. Network fixtures support development only. No real-person beneficiary lookup or on-chain action is required. |
| S03 · Day 1 and pilot | Load the bundled approved, cash-out and receipt examples. For a real pilot verify provider exports contain stable references, status, amount delivered, event time and reversal links where needed. Establish who can corroborate delivery. | Keep partner status at provider-reported. Mark unlinked and missing records and count them by state. |
| S04 · Day 1 | Use the public sponsor CSS as a design reference and verify computed styles and screenshots when a browser is available. Pack creation obtained published theme tokens. The browser access host failed before tab creation. | Use the documented tokens now and complete the browser visual QA in M07. |
| S05 · Day 1 and release | Review CMC data retention/redistribution terms for the account, the public demo payload and private retention. Use sample credit budgets and least fields. | Keep raw provider and CMC payloads out of exports and recordings. Retain permitted metadata/digest only and mark replay limitations. |
| S06 · M07 | Confirm the DoraHacks form, rubric and X URL order with authorized account access. An unauthenticated direct listing request returned HTTP 405 previously. | Prepare the verified sponsor checklist and leave draft links and account actions pending. |
| S07 · M08–M12 | Obtain an authorized provider sample plus payout matching rules and compare one real close with finance's current process. Verify secondary rail asset identity and usage terms. | Retain offline fixture/report status and label live pilot as NOT_RUN. |

## CMC fallback ladder

1. **F1** · Timed conversion on the documented authenticated Startup endpoint for matched USDC/UAH. Retain exact sample timestamps and apply policy. This is the intended event proof.
2. **F2** · If unavailable, test same-pair authenticated historical quotes with a documented interval. Accept a sample only if its timestamp passes the same stated precision policy. Any alternative corridor needs the right input currency and real replayable evidence, with the change recorded. Demonstrate and name whichever endpoint the product really uses.
3. **F3** · If no usable historical entitlement exists, still reconcile approved versus evidence-supported actual payment and show benchmark unavailable. A visible live CMC call can demonstrate the designed degraded state if it actually runs. Claim a CMC-backed historical comparison only after it succeeds. No fixture response counts as live event proof.
