# Build M10 · Auditor access and evidence governance

Work in the Cashout Close repository and verify the target remote. Dependencies: M09. Read root CLAUDE.md and docs/build-pack/README.md. Read docs/build-pack/05-modules/M10-auditor-access.md, 01-PRD.md, 02-TDD.md, 03-TEST-PLAN.md and 08-reference/README.md. Use the normal API/worker path and tenant-scoped Postgres.

Deliver Time-limited scoped access, append-only evidence access ledger and redacted export validation.

Write these failing tests before implementation.

- T-051 · expired, revoked and cross-tenant grants cannot read any artifact
- T-052 · recipient references and small-cohort disaggregation are withheld by policy
- T-053 · every successful export records version and subject scope
- T-054 · legacy complete and incomplete report states remain accurate

Implement in the following order.

1. Authorize audit readers per program/close and time window. Grant and withdraw through authenticated admin action.
2. Record requester, scope, version and export digest in the access ledger.
3. Apply aggregation/small-cohort rules to recipient-reidentification risk. Supply tightly scoped proof only under authorized request.
4. Export an access log projection and verify revocation and retention on previously generated exports.

Completion requires this result. An authorized auditor can audit frozen results within scope and access events remain traceable.

Run format/check, pnpm verify, and applicable integration/acceptance suites with a throwaway database. Document exact red/green commands, outcomes, integration status and decisions. Commit using `feat(m10): scope and audit evidence access` and include Refs in the body. Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.
