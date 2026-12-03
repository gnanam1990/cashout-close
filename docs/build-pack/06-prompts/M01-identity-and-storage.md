# Build M01 · Identity, tenancy and durable jobs

Work in the Cashout Close repository and verify the target remote. Dependencies: M00. Read root CLAUDE.md and docs/build-pack/README.md. Read docs/build-pack/05-modules/M01-identity-and-storage.md, 01-PRD.md, 02-TDD.md, 03-TEST-PLAN.md and 08-reference/README.md. Use the normal API/worker path and tenant-scoped Postgres.

Deliver Real sign-in and session revocation, RLS repos, job lease claim/heartbeat/recovery, health endpoints.

Write these failing tests before implementation.

- T-005 · cross-tenant read, write and composite FK fail under real app role
- T-006 · expired or revoked session and unprivileged role reject
- T-007 · simultaneous workers claim one active lease and stale token cannot persist
- T-008 · crash after lease claim permits a bounded retry
- T-009 · cross-origin write rejected and no secrets in error response

Implement in the following order.

1. Implement bootstrap CLI with input via stdin, Argon2id auth, private opaque session attributes and membership lookup.
2. Set default-deny RLS under the application role and tenant context transaction. Add signed Origin/CSRF guard and safe error middleware.
3. Implement job leasing and fenced completion, status reads and retry skeleton without network inside transactions.
4. Build sign-in and org shell using real session and authorized workspaces.

Completion requires this result. Persistence and authorization survive worker restart, and real app DB role enforces tenant boundary.

Run format/check, pnpm verify, and applicable integration/acceptance suites with a throwaway database. Document exact red/green commands, outcomes, integration status and decisions. Commit using `feat(m01): enforce organization access and fenced jobs` and include Refs in the body. Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.
