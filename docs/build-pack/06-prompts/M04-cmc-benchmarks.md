# Build M04 · Timed CMC currency benchmarks

Work in the Cashout Close repository and verify the target remote. Dependencies: M02, M03. Read root CLAUDE.md and docs/build-pack/README.md. Read docs/build-pack/05-modules/M04-cmc-benchmarks.md, 01-PRD.md, 02-TDD.md, 03-TEST-PLAN.md and 08-reference/README.md. Use the normal API/worker path and tenant-scoped Postgres.

Deliver Validated timed benchmark observation, normalized trace, outage semantics and replayable reference.

Write these failing tests before implementation.

- T-021 · exact USDC/UAH response normalizes losslessly and yields the expected market value
- T-022 · wrong ID, zero rate, omitted timestamps, >300s or prohibited future quote is unusable
- T-023 · 429 backoff and provider error classifications preserve known delivery evidence
- T-024 · concurrent same-key requests deduplicate persisted benchmark and apply budget
- T-025 · fallback daily observation never masquerades as intraday

Implement in the following order.

1. Request amount=1 using configured asset ID, fiat and exact target instant. Match successful response content and both source timestamps.
2. Parse source decimal without JavaScript Number, apply bounded precision and record signed offset, request, credit count and response digest.
3. Cache by endpoint, asset, fiat, instant and policy. Bound request time and shared quota, and expose typed missing/unusable results.
4. Run S01 opt-in on Startup key and document selected historical path. Place fixtures and captured public observation in distinct evidence categories.

Completion requires this result. Authorized live response shape is evidenced or explicitly blocked, and stale/unavailable quotes remain visible.

Run format/check, pnpm verify, and applicable integration/acceptance suites with a throwaway database. Document exact red/green commands, outcomes, integration status and decisions. Commit using `feat(m04): source dated CoinMarketCap observations` and include Refs in the body. Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.
