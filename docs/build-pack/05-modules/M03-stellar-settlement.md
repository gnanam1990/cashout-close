# M03 · Stellar settlement verification

**Milestone** · Event  
**Depends on** · M02

## Goal and boundary

Stellar settlement verification for the Cashout Close workflow. Apply the published PRD, TDD and role invariants. Make changes in a fresh Cashout Close feature branch.

**Inputs** · Approved operations, network registry and successful Horizon transaction/operation responses.

**Outputs** · Typed read-only chain observations, exact operation assignments and source failure reasons.

**Expected implementation paths** · packages/adapters/src/stellar.ts; packages/domain/src/settlement.ts; packages/db/migrations/0004_chain.sql; apps/worker/src/settlement-job.ts

Read [PRD](../01-PRD.md), [technical design](../02-TDD.md), [test plan](../03-TEST-PLAN.md), [UI specification](../04-UIUX-SPEC.md) and [reference contracts](../08-reference/README.md). In case of ambiguity preserve normative TDD constraints and document any decision.

## Build in order

1. Implement bounded Horizon requests, verify expected passphrase and reconstruct pagination with the cursor.
2. Parse operation identifier losslessly and align exact classic asset, send/receive and 7-decimal amount.
3. Persist a unique operation observation/link under the row's tenant; model transport/reorg policy and unsupported operation distinctly.
4. Run authorized public replay from S02 through the same adapter and preserve the safe digest and observed time.

## Tests first

- T-016 · paginated successful classic payment matches selected operation and exact amount
- T-017 · wrong issuer, network, payer, receiver or amount is rejected
- T-018 · failed tx, missing operation, path payment and testnet mismatch stay unverified
- T-019 · duplicate operation cannot settle two rows in one tenant
- T-020 · error and pagination retries cannot follow an untrusted URL

## Definition of done

A bundled contract replay and the authorized external probe are recorded distinctly; chain flow stays read-only.

Capture red and green evidence where meaningful. Integration tests use PostgreSQL and ordinary entry points. Use opt-in network runs only for authorized read probes. Preserve exact external evidence class.

## Ship it

Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.

Commit subject: `feat(m03): verify and deduplicate Stellar settlement evidence`. Add `Refs:` with covered test IDs to the commit body.
