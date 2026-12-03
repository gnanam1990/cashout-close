# Build M00 · Foundation and Day 1 probes

Work in the Cashout Close repository and verify the target remote. Dependencies: None. Read root CLAUDE.md and docs/build-pack/README.md. Read docs/build-pack/05-modules/M00-foundation.md, 01-PRD.md, 02-TDD.md, 03-TEST-PLAN.md and 08-reference/README.md. Use the normal API/worker path and tenant-scoped Postgres.

Deliver pnpm workspace, pinned runtimes, Compose, migration command, CI, repository rules, evidence register, redaction-safe probe scripts.

Write these failing tests before implementation.

- T-001 · clean clone installs pinned toolchain and builds from lockfile
- T-002 · migrations apply to empty DB and are idempotently tracked on rerun
- T-003 · unit and integration failures make the required verify job fail
- T-004 · probe logs redact auth headers, credentials, and raw private evidence

Implement in the following order.

1. Pin toolchain and define pnpm verify, db:migrate, test:unit, test:integration, test:e2e and build commands. Only wire suites that exist and add each to verify in its owning module.
2. Provision PostgreSQL roles and health checks. Install migrations in order and make repeated CI setup deterministic.
3. Run S01–S05 with supplied authorized inputs. Record response shape and endpoint entitlement, source dates, observation mode, allowed data retention and unrun evidence. Add manual clean-checkout notes.
4. Set branch protection and CI after authorized repository bootstrap. Configure PR template with test IDs, red/green evidence and scope.

Completion requires this result. One documented clean setup, deterministic CI, exact repository scope and all Day 1 spikes either measured or labeled.

Run format/check, pnpm verify, and applicable integration/acceptance suites with a throwaway database. Document exact red/green commands, outcomes, integration status and decisions. Commit using `chore(m00): scaffold Cashout Close and record Day 1 evidence` and include Refs in the body. Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.
