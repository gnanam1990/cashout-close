# Build M09 · Period close and scaled investigations

Work in the Cashout Close repository and verify the target remote. Dependencies: M08. Read root CLAUDE.md and docs/build-pack/README.md. Read docs/build-pack/05-modules/M09-period-close.md, 01-PRD.md, 02-TDD.md, 03-TEST-PLAN.md and 08-reference/README.md. Use the normal API/worker path and tenant-scoped Postgres.

Deliver Program-level rollups, late-arrival queues, review filters, coverage and cost trend exports.

Write these failing tests before implementation.

- T-047 · period sums include each eligible close version once and never mix currencies
- T-048 · late records create a correction rather than altering published totals
- T-049 · filter pagination keeps stable ordering under concurrent new rows
- T-050 · limits and load targets are reproduced with dataset and measurements

Implement in the following order.

1. Add organization-scoped periods with explicit currency and evidence cutoff. Aggregate immutable close versions, never open live records.
2. Paginate filtered exception queues, preserve independent decision history and bounded bulk proposals.
3. Add cohort-safe totals, period correction, rate cost reports and benchmark quote-quality metrics.
4. Benchmark realistic close and lookup targets with sampled service and DB timings.

Completion requires this result. Finance leads close a full program period with useful coverage and auditable corrections.

Run format/check, pnpm verify, and applicable integration/acceptance suites with a throwaway database. Document exact red/green commands, outcomes, integration status and decisions. Commit using `feat(m09): support program close and exception workload` and include Refs in the body. Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.
