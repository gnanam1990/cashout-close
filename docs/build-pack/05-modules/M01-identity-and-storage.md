# M01 · Identity, tenancy and durable jobs

**Milestone** · Event  
**Depends on** · M00

## Goal and boundary

Identity, tenancy and durable jobs for the Cashout Close workflow. Apply the published PRD, TDD and role invariants. Make changes in a fresh Cashout Close feature branch.

**Inputs** · Org membership roles, PostgreSQL base, auth configuration and job contracts.

**Outputs** · Real sign-in and session revocation, RLS repos, job lease claim/heartbeat/recovery, health endpoints.

**Expected implementation paths** · apps/web/app/api/v1/session/route.ts; packages/db/migrations/0002_identity_jobs.sql; packages/db/src/tenant.ts; apps/worker/src/leases.ts

Read [PRD](../01-PRD.md), [technical design](../02-TDD.md), [test plan](../03-TEST-PLAN.md), [UI specification](../04-UIUX-SPEC.md) and [reference contracts](../08-reference/README.md). In case of ambiguity preserve normative TDD constraints and document any decision.

## Build in order

1. Implement bootstrap CLI with input via stdin, Argon2id auth, private opaque session attributes and membership lookup.
2. Set default-deny RLS under the application role and tenant context transaction. Add signed Origin/CSRF guard and safe error middleware.
3. Implement job leasing and fenced completion, status reads and retry skeleton without network inside transactions.
4. Build sign-in and org shell using real session and authorized workspaces.

## Tests first

- T-005 · cross-tenant read, write and composite FK fail under real app role
- T-006 · expired or revoked session and unprivileged role reject
- T-007 · simultaneous workers claim one active lease and stale token cannot persist
- T-008 · crash after lease claim permits a bounded retry
- T-009 · cross-origin write rejected and no secrets in error response

## Definition of done

Persistence and authorization survive worker restart, and real app DB role enforces tenant boundary.

Capture red and green evidence where meaningful. Integration tests use PostgreSQL and ordinary entry points. Use opt-in network runs only for authorized read probes. Preserve exact external evidence class.

## Ship it

Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.

Commit subject: `feat(m01): enforce organization access and fenced jobs`. Add `Refs:` with covered test IDs to the commit body.
