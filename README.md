# Cashout Close

Cashout Close reconciles cash-assistance payout batches across three independent evidence types:

1. approved local-currency payout instructions,
2. Stellar USDC settlement evidence,
3. provider cash-out and recipient/reviewer receipt evidence.

It preserves evidence revisions, calculates exact integer minor-unit variance, assigns exception ownership, requires maker/checker close review, and exports immutable redacted close artifacts with SHA-256 digests.

## Local setup

Prerequisites: Node 22, pnpm 11 and Docker.

```bash
pnpm install
pnpm db:up
pnpm db:migrate
pnpm exec tsx scripts/bootstrap-demo.ts
pnpm dev
```

The web app runs at `http://localhost:3000`. Demo credentials are written only to `.local/demo-credentials.json` with mode `600`; do not commit that file.

Start the separate worker in another terminal:

```bash
pnpm worker:dev
```

For a one-shot worker pass in scripts/tests:

```bash
pnpm worker:once
```

## Verification

```bash
pnpm verify
```

This runs ESLint, Prettier check, strict typecheck, production builds, unit tests and disposable-database PostgreSQL integration tests.

Optional evidence scripts:

```bash
pnpm exec tsx scripts/demo-e2e.ts   # authenticated API + worker + close flow against localhost
pnpm exec tsx scripts/ui-audit.ts   # desktop/tablet/phone screenshots and console/overflow checks
pnpm test:e2e                       # Playwright smoke test, requires the dev server and demo data
```

## Demo data

Bundled files in `docs/build-pack/08-reference/examples` are synthetic. The UI labels benchmark and settlement provenance as synthetic fixture evidence. The application blocks `CUSTOMER` evidence unless `ALLOW_CUSTOMER_DATA=true` is explicitly configured.

Live CMC is intentionally **not** called without a user-provided API key. When `CMC_API_KEY` is present in the worker environment, reconciliation uses the read-only authenticated CMC conversion endpoint and reuses identical in-run target quotes through a zero-credit cache entry. Without that environment variable the deterministic demo uses clearly labeled fixture evidence. Stellar and CMC adapter helpers are read-only, bounded, server-side requests.

## Operational boundaries

- PostgreSQL RLS scopes every tenant table.
- Writes require authenticated session, same-origin headers, CSRF token and idempotency keys.
- Evidence imports are limited to 5 MiB and 5,000 rows.
- Amounts stay exact integer minor-unit strings in contracts and `numeric(38,0)`/bigint-style arithmetic internally.
- Jobs use PostgreSQL leases, fencing tokens and bounded retries.
- Closed versions are immutable; corrections create a new draft revision.
- Redacted exports omit recipient identifiers, Stellar addresses and raw provider payloads.
