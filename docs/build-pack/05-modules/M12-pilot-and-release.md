# M12 · Authorized pilot and full product release

**Milestone** · Full  
**Depends on** · M11

## Goal and boundary

Authorized pilot and full product release for the Cashout Close workflow. Apply the published PRD, TDD and role invariants. Make changes in a fresh Cashout Close feature branch.

**Inputs** · Pilot scope, rights and partner contract confirmed, runbooks, exact release candidate and baseline.

**Outputs** · Verified or clearly pending pilot evidence, performance delta, release artifacts and release tag.

**Expected implementation paths** · docs/pilot/; docs/runbooks/full-release.md; tests/e2e/pilot-acceptance.spec.ts; PROVEN.md

Read [PRD](../01-PRD.md), [technical design](../02-TDD.md), [test plan](../03-TEST-PLAN.md), [UI specification](../04-UIUX-SPEC.md) and [reference contracts](../08-reference/README.md). In case of ambiguity preserve normative TDD constraints and document any decision.

## Build in order

1. Set user authorization and baseline with the operator and reviewer. Match one real batch in a private tenant.
2. Compare manual close and Cashout Close row provenance, elapsed time and unexplained amounts.
3. Document errors, unsupported cases and recalculated differences. Keep participant records private and demo separate.
4. Cut full release after clean-checkout and scope verification. Obtain human approval before publishing any external material.

## Tests first

- T-060 · clean-checkout full path with two providers and role separation
- T-061 · pilot record labels authorized cohort, evidence provenance and legal storage scope
- T-062 · publishable report contains approved redaction and linked reproducible checks
- T-063 · release candidate exact SHA satisfies all retained scope gates

## Definition of done

Release is backed by exact scoped test and pilot evidence. If real data is pending, release notes say pilot NOT_RUN.

Capture red and green evidence where meaningful. Integration tests use PostgreSQL and ordinary entry points. Use opt-in network runs only for authorized read probes. Preserve exact external evidence class.

## Ship it

Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.

Commit subject: `chore(m12): qualify the full Cashout Close release`. Add `Refs:` with covered test IDs to the commit body.
