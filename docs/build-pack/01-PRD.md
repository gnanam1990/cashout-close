# Cashout Close PRD

## Product

A finance team receives three records for the same cash-assistance payment. The program approved a local-currency amount, a stablecoin payment settled, and a partner recorded what was cashed out. A chain receipt can establish the second event. Different dates, currencies, fees and identifiers complicate the final close. Cashout Close creates a batch-level ledger of what was approved, what is supported by each evidence source, and what needs attention. Every signed-off output has a reproducible version.

**Primary user** · Finance analyst or cash program operator. Imports evidence, triages mismatches and requests review. **Buyer** · NGO finance lead or disbursement partner serving multiple programs. Approves the close and controls policies. **Reader** · Donor or auditor receives a redacted export or controlled access with a specific role. **Partner** · Provides an agreed export. Beneficiaries need no new app, account or wallet.

Start with a program agreeing a fixed UAH cash obligation and a partner already providing access to timed cash-out records. Direct-to-wallet programs are an expansion because recipient choice and observation coverage differ. The operating evidence and market assumptions are in [research](00-context/03-research-evidence.md).

## Success and scope

| Outcome | Measure and release criterion |
|---|---|
| Faster close | Pilot median analyst minutes from accepted batch to signed close against an agreed baseline. Pilot target at least 30% lower, with a recorded baseline and sample size. |
| Fewer unknowns | Unresolved exposure in local minor units per 100 approved rows, and missing-evidence count separately. Pilot target is improvement without relabeling unknowns. |
| Traceability | Every reconciled row in acceptance has source grade and evidence IDs, identical deterministic replay, and an explicit reason for any unavailable derived figure. |
| Trust | Test separately for tenant leaks, incorrect approval under concurrent evidence changes, missing or ambiguous source IDs, and recipient reidentification in donor exports. |
| First corridor | One Stellar classic USDC path, UAH, approved batch JSON, partner cash-out JSON, independent receipt metadata JSON, real Postgres and role-gated approval. |

Track imported, linked, cash delivery observed, eligible-to-close, complete and incomplete counts with separate denominators. Report actual observation coverage alongside totals. Measure quote availability separately from delivery coverage. Supply the reconciliation numerators, currency, evidence time range and close version on every export.

No payment initiation, custody, beneficiary enrollment, compliance determinations, messaging, trading, on-chain contract deployment or LLM in the release. Local evidence remains read-only at the partner boundary. A customer-specific off-ramp, direct to wallet or additional settlement network enters through a defined adapter and policy version.

## User stories

| ID | Story | Acceptance |
|---|---|---|
| US-01 | Analyst sets up an approved payout batch | File preview validates size, schema, currency, network and references. Submission persists atomically. An identical file does not duplicate rows. Conflicting replacement requires explicit version and actor. |
| US-02 | Analyst verifies Stellar funding | The app confirms successful public or testnet transaction, operation type and identifiers, correct USDC issuer, amount and both parties. Coverage and error status appear per row. |
| US-03 | Analyst loads cash-out and receipt records | Exact structured references link either arrival order to an existing row. Duplicates, conflicts, pending provider records and missing corroboration are visible and counted. |
| US-04 | Analyst explains variance | Stored market benchmark includes both observed timestamps, endpoint and precision policy. Components sum exactly in minor units when evidence is complete. Stale, absent or out-of-scope observations produce available partial figures only. |
| US-05 | Analyst follows up on a mismatch | The row lists blocking reasons and source grades. An analyst can assign an owner and propose a resolution or an explicit outstanding exception. A resolution does not change facts. |
| US-06 | Finance lead closes an approved revision | A different authenticated actor approves the exact frozen input revision and produces a complete or with-exceptions snapshot with immutable evidence pointers. Concurrent updates reject stale approval. |
| US-07 | Auditor reviews the redacted result | A scoped, versioned report gives approved, reported, corroborated, unresolved and unquantified totals with no recipient IDs, transaction links or partner references. A correction creates a new report with a supersedes reference. |
| US-08 | Operator recovers an interrupted run | Jobs resume or reach a visible failed state. Repeat imports, retries and concurrent requests cannot create extra funding, cash-out observations or close versions. |
| US-09 | Lead supports new program and provider | After the event, accept split and reversed cash-outs and a second provider/rail only when reconciliation, privacy, replay and adoption checks pass. |

### Business hypothesis

Charge a recurring fee per corridor or monthly transaction volume to NGOs or payout providers already handling disbursements. Start with the delivery partner's finance or operations lead, then distribute through the provider's NGO accounts if the integration saves time. Costs include provider format upkeep, support, storage, monitoring, secure onboarding and CMC usage. Establish procurement and data terms, matched rows and close-time baseline before quoting savings. Willingness to pay and vendor commitments are open.

### Delivery

M00–M07 are the event release. M08–M12 mature provider and rail coverage, period-close operations, controlled evidence, reliability and pilot validation. See [modules](05-modules/INDEX.md), [sizing](08-reference/full-product-scope.md) and [cut list](08-reference/cut-list.md). Stick to the one recurring finance workflow across milestones.
