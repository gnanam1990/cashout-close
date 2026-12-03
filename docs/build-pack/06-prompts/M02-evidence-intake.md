# Build M02 · Approved and cash-out evidence intake

Work in the Cashout Close repository and verify the target remote. Dependencies: M01. Read root CLAUDE.md and docs/build-pack/README.md. Read docs/build-pack/05-modules/M02-evidence-intake.md, 01-PRD.md, 02-TDD.md, 03-TEST-PLAN.md and 08-reference/README.md. Use the normal API/worker path and tenant-scoped Postgres.

Deliver Validated batch and evidence records, immutable revision trail, import acknowledgements and normal UI upload.

Write these failing tests before implementation.

- T-010 · all bundled example documents validate and load in either evidence order
- T-011 · oversized, invalid currency, malformed numeric and duplicate-row files reject atomically
- T-012 · identical import retries return the same revision and mismatched key fails
- T-013 · concurrent evidence writes with same expected revision yield one success
- T-014 · later source revisions append only and old evidence remains immutable
- T-015 · conflicting provider ref and synthetic/customer boundary surface safely

Implement in the following order.

1. Implement file size/row limits and JSON schema validation for all three file types.
2. Normalize references, currency, amounts and source class with strict codes. Mark synthetic provenance.
3. Insert approved and imported observations within a single transaction. Version cash-out and receipt corrections with explicit provenance.
4. Accept identical replay without revision increment. Preserve conflicting valid records as conflicts. Provide import preview and read-after-submit.

Completion requires this result. A scoped user imports all three examples into actual storage and can trace every accepted row.

Run format/check, pnpm verify, and applicable integration/acceptance suites with a throwaway database. Document exact red/green commands, outcomes, integration status and decisions. Commit using `feat(m02): import versioned payout and cash-out evidence` and include Refs in the body. Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.
