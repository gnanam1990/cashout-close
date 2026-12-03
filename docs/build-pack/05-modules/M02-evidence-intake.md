# M02 · Approved and cash-out evidence intake

**Milestone** · Event  
**Depends on** · M01

## Goal and boundary

Approved and cash-out evidence intake for the Cashout Close workflow. Apply the published PRD, TDD and role invariants. Make changes in a fresh Cashout Close feature branch.

**Inputs** · Versioned approved batch, provider cash-out and receipt files plus a pinned program policy.

**Outputs** · Validated batch and evidence records, immutable revision trail, import acknowledgements and normal UI upload.

**Expected implementation paths** · packages/contracts/src/imports.ts; packages/db/migrations/0003_intake.sql; apps/web/app/o/[org]/batches/import/page.tsx; packages/domain/src/imports.ts

Read [PRD](../01-PRD.md), [technical design](../02-TDD.md), [test plan](../03-TEST-PLAN.md), [UI specification](../04-UIUX-SPEC.md) and [reference contracts](../08-reference/README.md). In case of ambiguity preserve normative TDD constraints and document any decision.

## Build in order

1. Implement file size/row limits and JSON schema validation for all three file types.
2. Normalize references, currency, amounts and source class with strict codes. Mark synthetic provenance.
3. Insert approved and imported observations within a single transaction. Version cash-out and receipt corrections with explicit provenance.
4. Accept identical replay without revision increment. Preserve conflicting valid records as conflicts. Provide import preview and read-after-submit.

## Tests first

- T-010 · all bundled example documents validate and load in either evidence order
- T-011 · oversized, invalid currency, malformed numeric and duplicate-row files reject atomically
- T-012 · identical import retries return the same revision and mismatched key fails
- T-013 · concurrent evidence writes with same expected revision yield one success
- T-014 · later source revisions append only and old evidence remains immutable
- T-015 · conflicting provider ref and synthetic/customer boundary surface safely

## Definition of done

A scoped user imports all three examples into actual storage and can trace every accepted row.

Capture red and green evidence where meaningful. Integration tests use PostgreSQL and ordinary entry points. Use opt-in network runs only for authorized read probes. Preserve exact external evidence class.

## Ship it

Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.

Commit subject: `feat(m02): import versioned payout and cash-out evidence`. Add `Refs:` with covered test IDs to the commit body.
