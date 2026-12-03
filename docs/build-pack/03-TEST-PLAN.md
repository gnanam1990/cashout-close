# Test-first acceptance plan

M00 establishes pinned pnpm scripts. Each module adds the corresponding test IDs, captures failure on intended behavior before implementation, and proves green at the normal entry point. Unit tests use deterministic clocks, decimal vectors and strict schemas. Integration tests use a throwaway PostgreSQL database under the real application role and fail clearly when DATABASE_URL_TEST is absent. Adapter tests replay explicit responses, including provider 429 and schema drift. E2E uses real auth, worker, database, local imports and output downloads. External probes are opt-in and separately reported.

Use `pnpm verify` for lint, format check, types, build, unit and integration tests, and for the E2E suite once present. Use `pnpm test:e2e` to reproduce the browser acceptance independently. Run actual live CMC evidence and approved Stellar reads separately. No mock receives a live label. Run the same commands from a clean checkout.

## Cross-cutting coverage

- Replays with identical files, schema errors in the final row, adversarial precision and rounding, conflicting source revisions, unsupported transfer types and wrong chain assets.
- Cross-organization object requests, session revocation, unauthorized closes, stale reviewer preview, duplicate request IDs, lost job leases and concurrent updates.
- Cash-out missing, pending, failed, corroborated and conflicting evidence with stale or absent quote. Assert stable classes, null arithmetic and all export numerators.
- At least one generator test enumerates signs, ranges and null patterns. Test safe bounds, exact cents and market decimal parse without floating conversion.
- Verify defensive authorization and output redaction in ordinary application tests. Capture one desktop and mobile accessibility check against the actual release.

## Canonical modules and tests

### M00 · Foundation and Day 1 probes

- T-001 · clean clone installs pinned toolchain and builds from lockfile
- T-002 · migrations apply to empty DB and are idempotently tracked on rerun
- T-003 · unit and integration failures make the required verify job fail
- T-004 · probe logs redact auth headers, credentials, and raw private evidence

### M01 · Identity, tenancy and durable jobs

- T-005 · cross-tenant read, write and composite FK fail under real app role
- T-006 · expired or revoked session and unprivileged role reject
- T-007 · simultaneous workers claim one active lease and stale token cannot persist
- T-008 · crash after lease claim permits a bounded retry
- T-009 · cross-origin write rejected and no secrets in error response

### M02 · Approved and cash-out evidence intake

- T-010 · all bundled example documents validate and load in either evidence order
- T-011 · oversized, invalid currency, malformed numeric and duplicate-row files reject atomically
- T-012 · identical import retries return the same revision and mismatched key fails
- T-013 · concurrent evidence writes with same expected revision yield one success
- T-014 · later source revisions append only and old evidence remains immutable
- T-015 · conflicting provider ref and synthetic/customer boundary surface safely

### M03 · Stellar settlement verification

- T-016 · paginated successful classic payment matches selected operation and exact amount
- T-017 · wrong issuer, network, payer, receiver or amount is rejected
- T-018 · failed tx, missing operation, path payment and testnet mismatch stay unverified
- T-019 · duplicate operation cannot settle two rows in one tenant
- T-020 · error and pagination retries cannot follow an untrusted URL

### M04 · Timed CMC currency benchmarks

- T-021 · exact USDC/UAH response normalizes losslessly and yields the expected market value
- T-022 · wrong ID, zero rate, omitted timestamps, >300s or prohibited future quote is unusable
- T-023 · 429 backoff and provider error classifications preserve known delivery evidence
- T-024 · concurrent same-key requests deduplicate persisted benchmark and apply budget
- T-025 · fallback daily observation never masquerades as intraday

### M05 · Reconciliation and exceptions

- T-026 · exact variance fixture sums to the approved-to-net gap
- T-027 · missing amount or quote only nulls its derived branches
- T-028 · pending, failed, conflicting and unobserved stay distinct with safe totals
- T-029 · approval gap, residual and required evidence independently affect readiness
- T-030 · randomized complete rows preserve signed telescoping identity and rounding
- T-031 · newer revision or lost lease prevents stale publication, deterministic replay matches

### M06 · Finance approval and immutable export

- T-032 · maker cannot review own result and auditor cannot approve
- T-033 · concurrent approval and evidence write cannot finalize stale state
- T-034 · close complete refuses an unresolved mandatory discrepancy
- T-035 · with-exceptions export carries signed and unquantified outstanding amounts
- T-036 · prior export digest immutable across corrected close and replay
- T-037 · export excludes IDs, wallet addresses, refs and spreadsheet formulas

### M07 · Event UX, deployment and demo release

- T-038 · two browser sessions close a three-row batch and issue a correction
- T-039 · keyboard, reduced motion, responsive layout and safe evidence display pass
- T-040 · remote outage survives import/run/close without invented values
- T-041 · clean deployment restart preserves history and passes readiness
- T-042 · authenticated CMC event probe is present or explicitly NOT_RUN

### M08 · Provider and settlement rail expansion

- T-043 · distinct split legs sum and duplicate attempts remain one
- T-044 · excess allocations, wrong references and out-of-order reversal remain exceptions
- T-045 · adapter rollout preserves versioned previous close bytes
- T-046 · finality and different decimals convert without cross-network conflation

### M09 · Period close and scaled investigations

- T-047 · period sums include each eligible close version once and never mix currencies
- T-048 · late records create a correction rather than altering published totals
- T-049 · filter pagination keeps stable ordering under concurrent new rows
- T-050 · limits and load targets are reproduced with dataset and measurements

### M10 · Auditor access and evidence governance

- T-051 · expired, revoked and cross-tenant grants cannot read any artifact
- T-052 · recipient references and small-cohort disaggregation are withheld by policy
- T-053 · every successful export records version and subject scope
- T-054 · legacy complete and incomplete report states remain accurate

### M11 · Operational reliability and data protection

- T-055 · restore reproduces allowed historical exports and current jobs
- T-056 · migration rolling restart preserves leases and idempotency
- T-057 · retention removes eligible payload without leaking in logs
- T-058 · identity rotation or membership revocation invalidates active session
- T-059 · alerts carry no raw provider or credential values

### M12 · Authorized pilot and full product release

- T-060 · clean-checkout full path with two providers and role separation
- T-061 · pilot record labels authorized cohort, evidence provenance and legal storage scope
- T-062 · publishable report contains approved redaction and linked reproducible checks
- T-063 · release candidate exact SHA satisfies all retained scope gates

## Event acceptance run

1. Create isolated demo org and two authentic users. Load the supplied schemas and samples. Retain sample indicators on every preview and report.
2. Use the approved recent Stellar transfer and CMC response for authorized event playback. Reconcile one matching row, one paid row with residual, and one missing cash-out. For offline numeric regression use the fixed fixture values, never the live rate.
3. Verify evidence grades and signed amounts. Assign the shortfall and missing remittance to owners. Request review and approve with exceptions using the second user.
4. Persist the original export and SHA-256. Correct the fee from 50 to 150 UAH with supplied synthetic provider revision. Resolve the explained gap only when program policy and evidence allow. Missing cash-out remains open.
5. Verify old snapshot bytes unchanged; repeat import and job, confirm no duplicate. Export second close. Verify no identifiers, raw provider file or key disclosure.
6. Restart web and worker, open both close versions, verify jobs and links. Capture commands, exact commit, fixture hash, screenshots, API observation mode and remaining NOT_RUN items.
