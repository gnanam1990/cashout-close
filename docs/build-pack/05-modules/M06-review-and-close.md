# M06 · Finance approval and immutable export

**Milestone** · Event  
**Depends on** · M05

## Goal and boundary

Finance approval and immutable export for the Cashout Close workflow. Apply the published PRD, TDD and role invariants. Make changes in a fresh Cashout Close feature branch.

**Inputs** · Scoped actor, current run digest, reviewer role, program policy and exception evidence.

**Outputs** · Explicit review workflow, two close kinds, frozen CSV/JSON and correction views.

**Expected implementation paths** · packages/domain/src/close.ts; packages/db/migrations/0007_closes.sql; packages/exports/src/redacted.ts; apps/web/app/o/[org]/batches/[id]/review/page.tsx

Read [PRD](../01-PRD.md), [technical design](../02-TDD.md), [test plan](../03-TEST-PLAN.md), [UI specification](../04-UIUX-SPEC.md) and [reference contracts](../08-reference/README.md). In case of ambiguity preserve normative TDD constraints and document any decision.

## Build in order

1. Request review of exact revision and narrow the approval role.
2. Under the batch lock compare current evidence revision, run digest, reviewer, proposer, and eligibility. Freeze snapshot and action atomically.
3. Export only the frozen allowlisted version. Use separate exposure and outstanding counts. Prevent CSV injection and ensure byte stability.
4. Append a correction draft referencing predecessor. Preserve old report bytes and audit history.

## Tests first

- T-032 · maker cannot review own result and auditor cannot approve
- T-033 · concurrent approval and evidence write cannot finalize stale state
- T-034 · close complete refuses an unresolved mandatory discrepancy
- T-035 · with-exceptions export carries signed and unquantified outstanding amounts
- T-036 · prior export digest immutable across corrected close and replay
- T-037 · export excludes IDs, wallet addresses, refs and spreadsheet formulas

## Definition of done

Two authenticated roles produce a versioned report and a corrected report with immutable provenance.

Capture red and green evidence where meaningful. Integration tests use PostgreSQL and ordinary entry points. Use opt-in network runs only for authorized read probes. Preserve exact external evidence class.

## Ship it

Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.

Commit subject: `feat(m06): approve and export immutable payout closes`. Add `Refs:` with covered test IDs to the commit body.
