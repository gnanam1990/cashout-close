# M04 · Timed CMC currency benchmarks

**Milestone** · Event  
**Depends on** · M02, M03

## Goal and boundary

Timed CMC currency benchmarks for the Cashout Close workflow. Apply the published PRD, TDD and role invariants. Make changes in a fresh Cashout Close feature branch.

**Inputs** · Program asset/fiat identity, cash-out amount and instant, allowance configuration.

**Outputs** · Validated timed benchmark observation, normalized trace, outage semantics and replayable reference.

**Expected implementation paths** · packages/adapters/src/cmc.ts; packages/domain/src/benchmark.ts; packages/db/migrations/0005_benchmarks.sql; apps/worker/src/cmc-budget.ts

Read [PRD](../01-PRD.md), [technical design](../02-TDD.md), [test plan](../03-TEST-PLAN.md), [UI specification](../04-UIUX-SPEC.md) and [reference contracts](../08-reference/README.md). In case of ambiguity preserve normative TDD constraints and document any decision.

## Build in order

1. Request amount=1 using configured asset ID, fiat and exact target instant. Match successful response content and both source timestamps.
2. Parse source decimal without JavaScript Number, apply bounded precision and record signed offset, request, credit count and response digest.
3. Cache by endpoint, asset, fiat, instant and policy. Bound request time and shared quota, and expose typed missing/unusable results.
4. Run S01 opt-in on Startup key and document selected historical path. Place fixtures and captured public observation in distinct evidence categories.

## Tests first

- T-021 · exact USDC/UAH response normalizes losslessly and yields the expected market value
- T-022 · wrong ID, zero rate, omitted timestamps, >300s or prohibited future quote is unusable
- T-023 · 429 backoff and provider error classifications preserve known delivery evidence
- T-024 · concurrent same-key requests deduplicate persisted benchmark and apply budget
- T-025 · fallback daily observation never masquerades as intraday

## Definition of done

Authorized live response shape is evidenced or explicitly blocked, and stale/unavailable quotes remain visible.

Capture red and green evidence where meaningful. Integration tests use PostgreSQL and ordinary entry points. Use opt-in network runs only for authorized read probes. Preserve exact external evidence class.

## Ship it

Branch from current main. For the authorized remote, run pnpm verify and applicable integration/acceptance checks, open the module PR with red and green evidence, wait for required checks, review the diff against this DoD, squash merge and remove the feature branch. Start the next module after merge. Where the coordinator controls remote actions, hand off the exact branch, head, tests and remaining actions. Add decisions to DECISIONS.md and evidence to PROVEN.md.

Commit subject: `feat(m04): source dated CoinMarketCap observations`. Add `Refs:` with covered test IDs to the commit body.
