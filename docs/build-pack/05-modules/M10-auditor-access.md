# M10 · Auditor access and evidence governance

**Milestone** · Full  
**Depends on** · M09

## Goal and boundary

Auditor access and evidence governance for the Cashout Close workflow. Apply the published PRD, TDD and role invariants. Make changes in a fresh Cashout Close feature branch.

**Inputs** · Closed reports, reviewer scope, pilot data retention rules and authorized audit readers.

**Outputs** · Time-limited scoped access, append-only evidence access ledger and redacted export validation.

**Expected implementation paths** · apps/web/app/o/[org]/audit/; packages/domain/src/auditor.ts; packages/db/migrations/0010_access_grants.sql

Read [PRD](../01-PRD.md), [technical design](../02-TDD.md), [test plan](../03-TEST-PLAN.md), [UI specification](../04-UIUX-SPEC.md) and [reference contracts](../08-reference/README.md). In case of ambiguity preserve normative TDD constraints and document any decision.

## Build in order

1. Authorize audit readers per program/close and time window. Grant and withdraw through authenticated admin action.
2. Record requester, scope, version and export digest in the access ledger.
3. Apply aggregation/small-cohort rules to recipient-reidentification risk. Supply tightly scoped proof only under authorized request.
4. Export an access log projection and verify revocation and retention on previously generated exports.

## Tests first

- T-051 · expired, revoked and cross-tenant grants cannot read any artifact
- T-052 · recipient references and small-cohort disaggregation are withheld by policy
- T-053 · every successful export records version and subject scope
- T-054 · legacy complete and incomplete report states remain accurate

## Definition of done

An authorized auditor can audit frozen results within scope and access events remain traceable.

Capture red and green evidence where meaningful. Integration tests use PostgreSQL and ordinary entry points. Use opt-in network runs only for authorized read probes. Preserve exact external evidence class.

## Ship it

Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.

Commit subject: `feat(m10): scope and audit evidence access`. Add `Refs:` with covered test IDs to the commit body.
