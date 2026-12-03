# M09 · Period close and scaled investigations

**Milestone** · Full  
**Depends on** · M08

## Goal and boundary

Period close and scaled investigations for the Cashout Close workflow. Apply the published PRD, TDD and role invariants. Make changes in a fresh Cashout Close feature branch.

**Inputs** · Versioned individual closes, team assignment operations and consistent policy.

**Outputs** · Program-level rollups, late-arrival queues, review filters, coverage and cost trend exports.

**Expected implementation paths** · packages/domain/src/period-close.ts; apps/web/app/o/[org]/periods/; packages/db/migrations/0009_periods.sql

Read [PRD](../01-PRD.md), [technical design](../02-TDD.md), [test plan](../03-TEST-PLAN.md), [UI specification](../04-UIUX-SPEC.md) and [reference contracts](../08-reference/README.md). In case of ambiguity preserve normative TDD constraints and document any decision.

## Build in order

1. Add organization-scoped periods with explicit currency and evidence cutoff. Aggregate immutable close versions, never open live records.
2. Paginate filtered exception queues, preserve independent decision history and bounded bulk proposals.
3. Add cohort-safe totals, period correction, rate cost reports and benchmark quote-quality metrics.
4. Benchmark realistic close and lookup targets with sampled service and DB timings.

## Tests first

- T-047 · period sums include each eligible close version once and never mix currencies
- T-048 · late records create a correction rather than altering published totals
- T-049 · filter pagination keeps stable ordering under concurrent new rows
- T-050 · limits and load targets are reproduced with dataset and measurements

## Definition of done

Finance leads close a full program period with useful coverage and auditable corrections.

Capture red and green evidence where meaningful. Integration tests use PostgreSQL and ordinary entry points. Use opt-in network runs only for authorized read probes. Preserve exact external evidence class.

## Ship it

Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.

Commit subject: `feat(m09): support program close and exception workload`. Add `Refs:` with covered test IDs to the commit body.
