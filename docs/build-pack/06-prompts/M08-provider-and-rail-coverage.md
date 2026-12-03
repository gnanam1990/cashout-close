# Build M08 · Provider and settlement rail expansion

Work in the Cashout Close repository and verify the target remote. Dependencies: M07. Read root CLAUDE.md and docs/build-pack/README.md. Read docs/build-pack/05-modules/M08-provider-and-rail-coverage.md, 01-PRD.md, 02-TDD.md, 03-TEST-PLAN.md and 08-reference/README.md. Use the normal API/worker path and tenant-scoped Postgres.

Deliver Second provider and read-only rail adapter, versioned split allocations and reversals.

Write these failing tests before implementation.

- T-043 · distinct split legs sum and duplicate attempts remain one
- T-044 · excess allocations, wrong references and out-of-order reversal remain exceptions
- T-045 · adapter rollout preserves versioned previous close bytes
- T-046 · finality and different decimals convert without cross-network conflation

Implement in the following order.

1. Run S07 on real schema, permitted fields, cursors and unique reference behavior. Keep new corridor dormant until verified.
2. Normalize input through contract tests. Add idempotent event keys, partial funding, multiple cash-out legs, corrections and reversals.
3. Verify secondary rail confirmation policy before allowing its status in a close. Keep per-leg time and allocated amounts.
4. Implement replay parity and migration of existing one-leg rows.

Completion requires this result. Verified provider contract or dormant fallback and tested ledger correctness across normal and reversed legs.

Run format/check, pnpm verify, and applicable integration/acceptance suites with a throwaway database. Document exact red/green commands, outcomes, integration status and decisions. Commit using `feat(m08): add versioned provider and settlement adapters` and include Refs in the body. Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.
