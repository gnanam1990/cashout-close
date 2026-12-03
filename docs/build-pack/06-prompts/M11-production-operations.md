# Build M11 · Operational reliability and data protection

Work in the Cashout Close repository and verify the target remote. Dependencies: M10. Read root CLAUDE.md and docs/build-pack/README.md. Read docs/build-pack/05-modules/M11-production-operations.md, 01-PRD.md, 02-TDD.md, 03-TEST-PLAN.md and 08-reference/README.md. Use the normal API/worker path and tenant-scoped Postgres.

Deliver Release hardening, encrypted imports and backups, tested restores, alerts, lifecycle operations, optional OIDC.

Write these failing tests before implementation.

- T-055 · restore reproduces allowed historical exports and current jobs
- T-056 · migration rolling restart preserves leases and idempotency
- T-057 · retention removes eligible payload without leaking in logs
- T-058 · identity rotation or membership revocation invalidates active session
- T-059 · alerts carry no raw provider or credential values

Implement in the following order.

1. Add role-limited retention procedure, review data handling terms, backup encryption and migration roll-forward.
2. Monitor queue age, quotas, provider reliability, missing data and blocked access without identifiers.
3. Exercise key rotation, backup restore, redeploy with live jobs and security control regression suites.
4. If OIDC is enabled, validate issuer, subject, PKCE/nonce and pre-provisioned memberships with a sandbox identity provider.

Completion requires this result. Operational targets independently exercised, with explicit untested dependencies and safe recovery runbooks.

Run format/check, pnpm verify, and applicable integration/acceptance suites with a throwaway database. Document exact red/green commands, outcomes, integration status and decisions. Commit using `chore(m11): rehearse recovery and harden pilot operations` and include Refs in the body. Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.
