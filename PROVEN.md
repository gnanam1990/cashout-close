# Proven evidence

Evidence classes: fixture, public, keyless, authenticated, production. Secrets and raw private evidence must never appear here.

## 2026-12-03 M00 bootstrap

- Repository initialized from `cashout-close-build-pack.zip`; initial docs commit `70f1426`.
- Public GitHub remote created after owner approval: `gnanam1990/cashout-close`.
- Owner selected direct-to-main workflow; deviation recorded in `DECISIONS.md`.
- Local toolchain observed: Node v22.23.1, pnpm 11.10.0, Docker 29.6.1, PostgreSQL client 17.10.
- `pnpm install` completed with lockfile; `esbuild` build approval is explicit in `pnpm-workspace.yaml`.
- `pnpm db:up` started PostgreSQL 16.10 in Docker on host port 56432 because 55432 is already occupied on this machine.
- `pnpm db:migrate` exit 0: `{"applied":["0001_meta.sql"],"total":1}`.
- `pnpm verify` exit 0 on 2026-12-03: lint, Prettier check, recursive typecheck, production build, 1 unit test and 1 PostgreSQL integration test passed.
- T-002 green evidence: disposable PostgreSQL database migration test passed; second migration run applied zero migrations and retained `schema_migrations` tracking.
- T-004 green evidence: unit redaction test passed for authorization, API key, cookie, password, token and raw provider response fields.
- Probe defaults are safe and explicit: `pnpm exec tsx scripts/probe-cmc.ts` output `{"status":"NOT_RUN","reason":"set ALLOW_LIVE_PROBES=true for authorized live probes"}`; Stellar probe returned the same `NOT_RUN` guard.
- T-001 green evidence: clean GitHub clone `/tmp/cashout-clean-kZUWmf/repo` completed `pnpm install --frozen-lockfile` and `pnpm build` with exit 0 at commit `39afe24`.
