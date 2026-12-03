# Build M07 · Event UX, deployment and demo release

Work in the Cashout Close repository and verify the target remote. Dependencies: M06. Read root CLAUDE.md and docs/build-pack/README.md. Read docs/build-pack/05-modules/M07-event-release.md, 01-PRD.md, 02-TDD.md, 03-TEST-PLAN.md and 08-reference/README.md. Use the normal API/worker path and tenant-scoped Postgres.

Deliver Accessible release interface, clean acceptance evidence, deployable image, narrated demo artifacts and release tag when authorized.

Write these failing tests before implementation.

- T-038 · two browser sessions close a three-row batch and issue a correction
- T-039 · keyboard, reduced motion, responsive layout and safe evidence display pass
- T-040 · remote outage survives import/run/close without invented values
- T-041 · clean deployment restart preserves history and passes readiness
- T-042 · authenticated CMC event probe is present or explicitly NOT_RUN

Implement in the following order.

1. Apply design tokens to all required screens and complete mobile, keyboard and error states.
2. Run fixture E2E with real Postgres/auth/worker, then separately authorized real CMC and public chain evidence on the normal import path.
3. Apply isolated demo tenancy, opt-in network and server-only secrets. Rehearse run and correction on the release commit.
4. Record ≤3 minute demo after approval. Verify submission links and complete release tag via coordinator.

Completion requires this result. Event release demonstrates the normal user path and exact external evidence status. Release tag after authorization.

Run format/check, pnpm verify, and applicable integration/acceptance suites with a throwaway database. Document exact red/green commands, outcomes, integration status and decisions. Commit using `chore(m07): qualify and document the event release` and include Refs in the body. Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.
