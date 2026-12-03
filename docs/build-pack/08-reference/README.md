# Implementation reference

## Inputs and outputs

| Contract | Example | Usage |
|---|---|---|
| [Program policy](schemas/program-policy.schema.json) | [Policy](examples/program-policy.json) | Tenant admin config. Explicit network, issuer, currency, matching evidence grade and tolerances. |
| [Approved batch](schemas/approved-batch.schema.json) | [Approved batch](examples/approved-batch.json) | Normal approved payout import. |
| [Cash-out input](schemas/provider-cashouts.schema.json) | [Initial](examples/provider-cashouts.json) · [Correction](examples/provider-correction.json) | Partner reported gross, converted quantity, fee, net and time. |
| [Receipt input](schemas/receipt-observations.schema.json) | [Receipt metadata](examples/receipt-observations.json) | Independent corroboration or partner source requiring explicit label. |
| [Benchmark](schemas/benchmark-observation.schema.json) | [Fixed fixture](examples/benchmark-observation.json) | Normalized CMC values, effective timestamps and status. |
| [Run](schemas/run-status.schema.json) | [Successful run](examples/run-status.json) | Async status and input fingerprint. |
| [Row result](schemas/row-result.schema.json) | [Exception example](examples/row-result.json) | Internal row projection. |
| [Close export](schemas/close-export.schema.json) | [Version 1 example](examples/close-export.json) | Redacted frozen close. |

Other files include [environment template](env.example), [Horizon fixture](examples/horizon-payment.fixture.json), [calculation vectors](calculation-vectors.md), [dated plan](day-plan.md), [product sizing](full-product-scope.md), [risk register](risk-register.md), [scope cuts](cut-list.md) and [glossary](glossary.md).

Schemas specify JSON Schema 2020-12 structure. Domain-level validation additionally checks timestamps, network, strict amounts and source membership.

- Approved payload uses expected_batch_revision null to create. An existing draft batch requires the current revision and same program, currency, immutable batch reference and classification. Replace approved values as a new version, preserve stable payout IDs where retained, archive removed rows and invalidate prior run/review. A closed batch first needs a correction draft. For cash-out and receipt imports, use the exact current batch revision. Preview updates only metadata and cannot change existing records.
- Source records identify new cash-out and receipt versions at revision 1 with null predecessor. A correction requires the previous current valid revision and increments once. Receiving a different payload at an identical source revision records a conflict or safely rejects with explicit conflict indication. An identical replay returns its original result even after the batch revision moves. Receipt evidence sources are configured by tenant and can be corroborating only if explicitly eligible, distinct from partner source and accepted by the current workflow.
- The fixture sequence is create revision 1 → partner revision 2 → receipt revision 3 → first close at revision 3 → correction draft at revision 4 → partner revision 2 import creates batch revision 5. Attaching evidence in the other order requires replacing expected_batch_revision from the current API response.
- Baseline imports rely on a test-only synthetic network and issuer registry. Horizon example identifiers and wallet addresses are synthetic and cannot support a real replay. The live setup requires S02 references. Never present the sample payout as beneficiary data.
- Import request sizes are 5 MiB and up to 5,000 rows. API amounts are decimal integer strings. Input bound is 18 digits, result differences up to 18 digits checked explicitly and totals 38 digits. Aggregate DB projections may be numeric(38,0). Rates permit up to 30 fractional digits. Check terminal operation/page limits and quote rate bounds before arithmetic.
- Redacted export contains presentation row labels and controlled reason codes only. Use aggregate-only presentation for externally published examples that could otherwise reveal beneficiary attributes. A digest authenticates artifact bytes relative to an internally authorized snapshot. The export contains no per-row transaction proof or personal identifier.
