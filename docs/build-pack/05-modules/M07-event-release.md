# M07 · Event UX, deployment and demo release

**Milestone** · Event  
**Depends on** · M06

## Goal and boundary

Event UX, deployment and demo release for the Cashout Close workflow. Apply the published PRD, TDD and role invariants. Make changes in a fresh Cashout Close feature branch.

**Inputs** · Completed working product, Day 1 probe results, event and proof checklist.

**Outputs** · Accessible release interface, clean acceptance evidence, deployable image, narrated demo artifacts and release tag when authorized.

**Expected implementation paths** · apps/web/styles/theme.css; tests/e2e/reconcile-close.spec.ts; docs/runbooks/event-release.md; PROVEN.md

Read [PRD](../01-PRD.md), [technical design](../02-TDD.md), [test plan](../03-TEST-PLAN.md), [UI specification](../04-UIUX-SPEC.md) and [reference contracts](../08-reference/README.md). In case of ambiguity preserve normative TDD constraints and document any decision.

## Build in order

1. Apply design tokens to all required screens and complete mobile, keyboard and error states.
2. Run fixture E2E with real Postgres/auth/worker, then separately authorized real CMC and public chain evidence on the normal import path.
3. Apply isolated demo tenancy, opt-in network and server-only secrets. Rehearse run and correction on the release commit.
4. Record ≤3 minute demo after approval. Verify submission links and complete release tag via coordinator.

## Tests first

- T-038 · two browser sessions close a three-row batch and issue a correction
- T-039 · keyboard, reduced motion, responsive layout and safe evidence display pass
- T-040 · remote outage survives import/run/close without invented values
- T-041 · clean deployment restart preserves history and passes readiness
- T-042 · authenticated CMC event probe is present or explicitly NOT_RUN

## Definition of done

Event release demonstrates the normal user path and exact external evidence status. Release tag after authorization.

Capture red and green evidence where meaningful. Integration tests use PostgreSQL and ordinary entry points. Use opt-in network runs only for authorized read probes. Preserve exact external evidence class.

## Ship it

Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.

Commit subject: `chore(m07): qualify and document the event release`. Add `Refs:` with covered test IDs to the commit body.
