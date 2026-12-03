# M05 · Reconciliation and exceptions

**Milestone** · Event  
**Depends on** · M02–M04

## Goal and boundary

Reconciliation and exceptions for the Cashout Close workflow. Apply the published PRD, TDD and role invariants. Make changes in a fresh Cashout Close feature branch.

**Inputs** · Frozen approved row, chain and cash-out evidence, latest validated receipt, usable or unavailable benchmark and policy.

**Outputs** · Pure result projection, reason codes, replay digest, exception assignment, job status and row drill-down.

**Expected implementation paths** · packages/domain/src/reconcile.ts; packages/domain/src/match.ts; packages/db/migrations/0006_runs.sql; apps/worker/src/reconcile-job.ts; apps/web/app/o/[org]/batches/[id]/rows/[row]/page.tsx

Read [PRD](../01-PRD.md), [technical design](../02-TDD.md), [test plan](../03-TEST-PLAN.md), [UI specification](../04-UIUX-SPEC.md) and [reference contracts](../08-reference/README.md). In case of ambiguity preserve normative TDD constraints and document any decision.

## Build in order

1. Match exact payout and source keys and independently rate local evidence. Add status for unobserved cash-out.
2. Calculate signed minor-unit components and residual. Preserve missing versus zero. Compute exposure, overage and coverage summaries.
3. Persist deterministic run output and issues in one fenced transaction. Do not move ready state from stale results.
4. Expose batch totals, reasons, and append-only exception actions. Reopen review when evidence changes.

## Tests first

- T-026 · exact variance fixture sums to the approved-to-net gap
- T-027 · missing amount or quote only nulls its derived branches
- T-028 · pending, failed, conflicting and unobserved stay distinct with safe totals
- T-029 · approval gap, residual and required evidence independently affect readiness
- T-030 · randomized complete rows preserve signed telescoping identity and rounding
- T-031 · newer revision or lost lease prevents stale publication, deterministic replay matches

## Definition of done

Real job retrieves evidence, computes deterministic results and gives unresolved rows an owner and reason.

Capture red and green evidence where meaningful. Integration tests use PostgreSQL and ordinary entry points. Use opt-in network runs only for authorized read probes. Preserve exact external evidence class.

## Ship it

Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.

Commit subject: `feat(m05): reconcile approved amounts and triage exceptions`. Add `Refs:` with covered test IDs to the commit body.
