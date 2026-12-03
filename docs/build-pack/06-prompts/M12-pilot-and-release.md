# Build M12 · Authorized pilot and full product release

Work in the Cashout Close repository and verify the target remote. Dependencies: M11. Read root CLAUDE.md and docs/build-pack/README.md. Read docs/build-pack/05-modules/M12-pilot-and-release.md, 01-PRD.md, 02-TDD.md, 03-TEST-PLAN.md and 08-reference/README.md. Use the normal API/worker path and tenant-scoped Postgres.

Deliver Verified or clearly pending pilot evidence, performance delta, release artifacts and release tag.

Write these failing tests before implementation.

- T-060 · clean-checkout full path with two providers and role separation
- T-061 · pilot record labels authorized cohort, evidence provenance and legal storage scope
- T-062 · publishable report contains approved redaction and linked reproducible checks
- T-063 · release candidate exact SHA satisfies all retained scope gates

Implement in the following order.

1. Set user authorization and baseline with the operator and reviewer. Match one real batch in a private tenant.
2. Compare manual close and Cashout Close row provenance, elapsed time and unexplained amounts.
3. Document errors, unsupported cases and recalculated differences. Keep participant records private and demo separate.
4. Cut full release after clean-checkout and scope verification. Obtain human approval before publishing any external material.

Completion requires this result. Release is backed by exact scoped test and pilot evidence. If real data is pending, release notes say pilot NOT_RUN.

Run format/check, pnpm verify, and applicable integration/acceptance suites with a throwaway database. Document exact red/green commands, outcomes, integration status and decisions. Commit using `chore(m12): qualify the full Cashout Close release` and include Refs in the body. Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.
