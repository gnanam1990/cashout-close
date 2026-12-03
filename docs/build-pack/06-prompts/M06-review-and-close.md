# Build M06 · Finance approval and immutable export

Work in the Cashout Close repository and verify the target remote. Dependencies: M05. Read root CLAUDE.md and docs/build-pack/README.md. Read docs/build-pack/05-modules/M06-review-and-close.md, 01-PRD.md, 02-TDD.md, 03-TEST-PLAN.md and 08-reference/README.md. Use the normal API/worker path and tenant-scoped Postgres.

Deliver Explicit review workflow, two close kinds, frozen CSV/JSON and correction views.

Write these failing tests before implementation.

- T-032 · maker cannot review own result and auditor cannot approve
- T-033 · concurrent approval and evidence write cannot finalize stale state
- T-034 · close complete refuses an unresolved mandatory discrepancy
- T-035 · with-exceptions export carries signed and unquantified outstanding amounts
- T-036 · prior export digest immutable across corrected close and replay
- T-037 · export excludes IDs, wallet addresses, refs and spreadsheet formulas

Implement in the following order.

1. Request review of exact revision and narrow the approval role.
2. Under the batch lock compare current evidence revision, run digest, reviewer, proposer, and eligibility. Freeze snapshot and action atomically.
3. Export only the frozen allowlisted version. Use separate exposure and outstanding counts. Prevent CSV injection and ensure byte stability.
4. Append a correction draft referencing predecessor. Preserve old report bytes and audit history.

Completion requires this result. Two authenticated roles produce a versioned report and a corrected report with immutable provenance.

Run format/check, pnpm verify, and applicable integration/acceptance suites with a throwaway database. Document exact red/green commands, outcomes, integration status and decisions. Commit using `feat(m06): approve and export immutable payout closes` and include Refs in the body. Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.
