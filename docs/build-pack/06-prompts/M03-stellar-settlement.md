# Build M03 · Stellar settlement verification

Work in the Cashout Close repository and verify the target remote. Dependencies: M02. Read root CLAUDE.md and docs/build-pack/README.md. Read docs/build-pack/05-modules/M03-stellar-settlement.md, 01-PRD.md, 02-TDD.md, 03-TEST-PLAN.md and 08-reference/README.md. Use the normal API/worker path and tenant-scoped Postgres.

Deliver Typed read-only chain observations, exact operation assignments and source failure reasons.

Write these failing tests before implementation.

- T-016 · paginated successful classic payment matches selected operation and exact amount
- T-017 · wrong issuer, network, payer, receiver or amount is rejected
- T-018 · failed tx, missing operation, path payment and testnet mismatch stay unverified
- T-019 · duplicate operation cannot settle two rows in one tenant
- T-020 · error and pagination retries cannot follow an untrusted URL

Implement in the following order.

1. Implement bounded Horizon requests, verify expected passphrase and reconstruct pagination with the cursor.
2. Parse operation identifier losslessly and align exact classic asset, send/receive and 7-decimal amount.
3. Persist a unique operation observation/link under the row's tenant; model transport/reorg policy and unsupported operation distinctly.
4. Run authorized public replay from S02 through the same adapter and preserve the safe digest and observed time.

Completion requires this result. A bundled contract replay and the authorized external probe are recorded distinctly; chain flow stays read-only.

Run format/check, pnpm verify, and applicable integration/acceptance suites with a throwaway database. Document exact red/green commands, outcomes, integration status and decisions. Commit using `feat(m03): verify and deduplicate Stellar settlement evidence` and include Refs in the body. Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.
