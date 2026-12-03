# M11 · Operational reliability and data protection

**Milestone** · Full  
**Depends on** · M10

## Goal and boundary

Operational reliability and data protection for the Cashout Close workflow. Apply the published PRD, TDD and role invariants. Make changes in a fresh Cashout Close feature branch.

**Inputs** · Event stack, pilot data policy, operational targets and trusted identity provider when available.

**Outputs** · Release hardening, encrypted imports and backups, tested restores, alerts, lifecycle operations, optional OIDC.

**Expected implementation paths** · docs/runbooks/; deploy/; packages/db/src/retention.ts; apps/web/src/auth/oidc.ts; tests/ops/

Read [PRD](../01-PRD.md), [technical design](../02-TDD.md), [test plan](../03-TEST-PLAN.md), [UI specification](../04-UIUX-SPEC.md) and [reference contracts](../08-reference/README.md). In case of ambiguity preserve normative TDD constraints and document any decision.

## Build in order

1. Add role-limited retention procedure, review data handling terms, backup encryption and migration roll-forward.
2. Monitor queue age, quotas, provider reliability, missing data and blocked access without identifiers.
3. Exercise key rotation, backup restore, redeploy with live jobs and security control regression suites.
4. If OIDC is enabled, validate issuer, subject, PKCE/nonce and pre-provisioned memberships with a sandbox identity provider.

## Tests first

- T-055 · restore reproduces allowed historical exports and current jobs
- T-056 · migration rolling restart preserves leases and idempotency
- T-057 · retention removes eligible payload without leaking in logs
- T-058 · identity rotation or membership revocation invalidates active session
- T-059 · alerts carry no raw provider or credential values

## Definition of done

Operational targets independently exercised, with explicit untested dependencies and safe recovery runbooks.

Capture red and green evidence where meaningful. Integration tests use PostgreSQL and ordinary entry points. Use opt-in network runs only for authorized read probes. Preserve exact external evidence class.

## Ship it

Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.

Commit subject: `chore(m11): rehearse recovery and harden pilot operations`. Add `Refs:` with covered test IDs to the commit body.
