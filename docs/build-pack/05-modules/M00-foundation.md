# M00 · Foundation and Day 1 probes

**Milestone** · Event  
**Depends on** · None

## Goal and boundary

Foundation and Day 1 probes for the Cashout Close workflow. Apply the published PRD, TDD and role invariants. Make changes in a fresh Cashout Close feature branch.

**Inputs** · New repository, plan, public endpoint documentation and authorized account capability if available.

**Outputs** · pnpm workspace, pinned runtimes, Compose, migration command, CI, repository rules, evidence register, redaction-safe probe scripts.

**Expected implementation paths** · .github/workflows/verify.yml; .github/pull_request_template.md; compose.yaml; package.json; pnpm-workspace.yaml; scripts/probe-cmc.ts; scripts/probe-stellar.ts; DECISIONS.md; PROVEN.md

Read [PRD](../01-PRD.md), [technical design](../02-TDD.md), [test plan](../03-TEST-PLAN.md), [UI specification](../04-UIUX-SPEC.md) and [reference contracts](../08-reference/README.md). In case of ambiguity preserve normative TDD constraints and document any decision.

## Build in order

1. Pin toolchain and define pnpm verify, db:migrate, test:unit, test:integration, test:e2e and build commands. Only wire suites that exist and add each to verify in its owning module.
2. Provision PostgreSQL roles and health checks. Install migrations in order and make repeated CI setup deterministic.
3. Run S01–S05 with supplied authorized inputs. Record response shape and endpoint entitlement, source dates, observation mode, allowed data retention and unrun evidence. Add manual clean-checkout notes.
4. Set branch protection and CI after authorized repository bootstrap. Configure PR template with test IDs, red/green evidence and scope.

## Tests first

- T-001 · clean clone installs pinned toolchain and builds from lockfile
- T-002 · migrations apply to empty DB and are idempotently tracked on rerun
- T-003 · unit and integration failures make the required verify job fail
- T-004 · probe logs redact auth headers, credentials, and raw private evidence

## Definition of done

One documented clean setup, deterministic CI, exact repository scope and all Day 1 spikes either measured or labeled.

Capture red and green evidence where meaningful. Integration tests use PostgreSQL and ordinary entry points. Use opt-in network runs only for authorized read probes. Preserve exact external evidence class.

## Ship it

Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.

Commit subject: `chore(m00): scaffold Cashout Close and record Day 1 evidence`. Add `Refs:` with covered test IDs to the commit body.
