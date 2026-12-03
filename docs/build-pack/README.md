# Cashout Close build pack

Cashout Close helps a cash-assistance finance team reconcile approved payouts, Stellar USDC transfers and local cash-out records. It explains any remaining difference, assigns an owner and produces an individually reviewable, redacted batch close. CoinMarketCap supplies the dated market benchmark.

## Start here

In a **new Cashout Close repository**, unpack the archive and put the contents of its top-level `cashout-close-build-pack/` directory into `docs/build-pack/`. Copy [CLAUDE.md](CLAUDE.md) into that repository root and paste the [bootstrap prompt](06-prompts/00-bootstrap.md) into the build chat. M00 verifies the intended repository before any remote action. The source build pack contains specifications and test vectors.

1. Read the [PRD](01-PRD.md), [technical design](02-TDD.md), [test plan](03-TEST-PLAN.md), and [UI specification](04-UIUX-SPEC.md).
2. Start [day one](08-reference/day-plan.md) with the [feasibility spikes](00-context/05-feasibility-and-gaps.md). The official terms and data limits are in the [event brief](00-context/01-hackathon-brief.md) and [API digest](00-context/02-sponsor-docs-digest.md).
3. Use the [module index](05-modules/INDEX.md) and [copy-paste prompts](06-prompts/INDEX.md). Follow the module's dependencies, canonical test IDs and approval boundaries.
4. Use the [reference index](08-reference/README.md) for schemas, example imports, calculation vectors, the risk register and the scope-cut order.
5. Read the [demo and submission index](07-demo-and-submission/README.md) before recording or preparing a public entry.

## Two delivery milestones

- **Event release** · M00–M07. One recent USDC/UAH corridor, one Stellar ingestion path, one partner export, real persistence and authentication, approved-to-close workflow and an authenticated CMC trace on screen.
- **Full product** · M00–M12. Second provider and settlement rail, exceptions at scale, controlled auditor access, operational recovery and an authorized pilot. Estimate **405–485 independently reviewable development commits**. Per-module squash merges yield fewer commits on main.

## Evidence status

Official event rules, CMC endpoint contracts, direct public Stellar Horizon availability, and the Circle mainnet USDC issuer were checked on 2 December 2026. See the [evidence register](00-context/05-feasibility-and-gaps.md) for the keyless probe result and the distinguished authenticated check. There is no product code or live NGO/pilot proof in this pack. Sample partner records are synthetic. A usable partner join key, real cash-out records, live account entitlement and permitted CMC archive/export behavior require verification. Cashout Close has read-only integrations and treats on-chain settlement, provider-reported payout and independently supported local receipts as separate evidence.
