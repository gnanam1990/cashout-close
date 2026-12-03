# M08 · Provider and settlement rail expansion

**Milestone** · Full  
**Depends on** · M07

## Goal and boundary

Provider and settlement rail expansion for the Cashout Close workflow. Apply the published PRD, TDD and role invariants. Make changes in a fresh Cashout Close feature branch.

**Inputs** · Authorized secondary partner format, reviewed rail and token constants, existing payout policy.

**Outputs** · Second provider and read-only rail adapter, versioned split allocations and reversals.

**Expected implementation paths** · packages/adapters/src/providers/; packages/adapters/src/secondary-rail.ts; packages/domain/src/allocations.ts; packages/db/migrations/0008_allocations.sql

Read [PRD](../01-PRD.md), [technical design](../02-TDD.md), [test plan](../03-TEST-PLAN.md), [UI specification](../04-UIUX-SPEC.md) and [reference contracts](../08-reference/README.md). In case of ambiguity preserve normative TDD constraints and document any decision.

## Build in order

1. Run S07 on real schema, permitted fields, cursors and unique reference behavior. Keep new corridor dormant until verified.
2. Normalize input through contract tests. Add idempotent event keys, partial funding, multiple cash-out legs, corrections and reversals.
3. Verify secondary rail confirmation policy before allowing its status in a close. Keep per-leg time and allocated amounts.
4. Implement replay parity and migration of existing one-leg rows.

## Tests first

- T-043 · distinct split legs sum and duplicate attempts remain one
- T-044 · excess allocations, wrong references and out-of-order reversal remain exceptions
- T-045 · adapter rollout preserves versioned previous close bytes
- T-046 · finality and different decimals convert without cross-network conflation

## Definition of done

Verified provider contract or dormant fallback and tested ledger correctness across normal and reversed legs.

Capture red and green evidence where meaningful. Integration tests use PostgreSQL and ordinary entry points. Use opt-in network runs only for authorized read probes. Preserve exact external evidence class.

## Ship it

Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.

Commit subject: `feat(m08): add versioned provider and settlement adapters`. Add `Refs:` with covered test IDs to the commit body.
