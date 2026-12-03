# Build M05 · Reconciliation and exceptions

Work in the Cashout Close repository and verify the target remote. Dependencies: M02–M04. Read root CLAUDE.md and docs/build-pack/README.md. Read docs/build-pack/05-modules/M05-reconcile-and-triage.md, 01-PRD.md, 02-TDD.md, 03-TEST-PLAN.md and 08-reference/README.md. Use the normal API/worker path and tenant-scoped Postgres.

Deliver Pure result projection, reason codes, replay digest, exception assignment, job status and row drill-down.

Write these failing tests before implementation.

- T-026 · exact variance fixture sums to the approved-to-net gap
- T-027 · missing amount or quote only nulls its derived branches
- T-028 · pending, failed, conflicting and unobserved stay distinct with safe totals
- T-029 · approval gap, residual and required evidence independently affect readiness
- T-030 · randomized complete rows preserve signed telescoping identity and rounding
- T-031 · newer revision or lost lease prevents stale publication, deterministic replay matches

Implement in the following order.

1. Match exact payout and source keys and independently rate local evidence. Add status for unobserved cash-out.
2. Calculate signed minor-unit components and residual. Preserve missing versus zero. Compute exposure, overage and coverage summaries.
3. Persist deterministic run output and issues in one fenced transaction. Do not move ready state from stale results.
4. Expose batch totals, reasons, and append-only exception actions. Reopen review when evidence changes.

Completion requires this result. Real job retrieves evidence, computes deterministic results and gives unresolved rows an owner and reason.

Run format/check, pnpm verify, and applicable integration/acceptance suites with a throwaway database. Document exact red/green commands, outcomes, integration status and decisions. Commit using `feat(m05): reconcile approved amounts and triage exceptions` and include Refs in the body. Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.
