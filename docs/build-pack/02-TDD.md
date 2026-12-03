# Cashout Close technical design

## Architecture

```mermaid
flowchart LR
  F[Finance user] --> A[Next.js UI and API]
  A --> D[(PostgreSQL)]
  W[Worker] --> D
  W --> H[Stellar Horizon read API]
  W --> C[CMC market data API]
  A --> X[Versioned redacted exports]
  subgraph Shared libraries
    R[Validation, exact amounts, matching, reconciliation]
  end
  A --> R
  W --> R
```

Use Node 22, pnpm, TypeScript strict, Next.js App Router in Node runtime, PostgreSQL 16, SQL migrations and a worker process. Pin direct packages and their CLI versions, lock dependencies and pin container versions in M00. Use Zod or schema-compiled validators at domain boundaries with parity tests against [reference contracts](08-reference/README.md). Tests use Vitest and Playwright. Initialize one site database, one worker and optionally a TLS reverse proxy. Persist app state in PostgreSQL. Server runtime handles authentication, parsing, projections, signed-off export and secret access. The browser receives authorized views under the same origin. Read-only adapters call allowlisted CMC and Horizon hosts. No signing SDK, smart contract, wallet, LLM or agent tool is needed. A mock is suitable for adapter contract tests only.

### Repository target

```text
apps/web/                 pages, auth, handlers, components
apps/worker/              jobs, remote API orchestration, probes
packages/domain/         money, match, reconcile, policy, states
packages/db/             migrations, repositories, tenant context
packages/contracts/      validators, request and response schemas
packages/adapters/       CMC, Horizon, provider format normalization
packages/exports/        versioned redacted CSV and JSON encoders
tests/e2e/               clean runtime, two roles, corrections, exports
docs/build-pack/         unpacked specs
DECISIONS.md
PROVEN.md
```

## Money and identity

- UAH uses ISO currency and integer kopiyky. Stellar USDC uses 7 decimal places. Across JSON store exact numeric values in strings. Parse and check bounds before DB writes. Use signed bigint for differences and unsigned bigint-compatible values for imported amounts. Round to the closest minor unit with ties away from zero for market valuation once at the derived row boundary. Never round to make a discrepancy pass. Sum with bigint and fail if an output exceeds its declared bound.
- CMC benchmark rate is a bounded decimal string read losslessly from numeric JSON. CMC USDC asset ID and fiat mapping are configuration pinned to a policy version. Rate, source time, quote time and publication status travel together. Observe CMC timestamps within 300 seconds of cash-out. A later sample is labeled with its signed offset and can be used only by policy. An exact accounting replay uses the stored normalized observation, never a fresh quote in its place.
- Time is UTC RFC3339 with offset Z on input and timestamptz in storage. Time comparisons use instants. The settlement evidence key is `(network, transaction_hash, operation_id)`. Provider event key is `(tenant, provider_id, cashout_id, revision)`. Receipt event key is `(tenant, source_id, receipt_id, revision)`. Match within tenant and approved program by exact payout ID plus expected provider ID and provider reference. No amount/date fuzzy matching. Chain operation must additionally match approved issuer, network, payer, destination, and expected atomic units for the one-operation MVP. Unsupported path payments get a reason and remain unmatched.
- Example input files use synthetic records. The live demo attaches a separately approved public transaction to a selected row through the normal import path. Fixture values and expected precision are documented independently.

## Data model and cross-tenant isolation

Every business record is tenant-owned. Use composite keys or unique constraints `(tenant_id,id)` and composite references, including all edges into program, batch, row, evidence, actor membership and close. Resolve tenant membership server-side from authenticated user and route organization. Enable PostgreSQL RLS with default-deny policies, a non-owner web/worker application role with no bypass and transaction-local tenant context. Separate migration/bootstrap privileges and test real role behavior. Global user identity and narrow session lookup are outside tenant tables and accessible through a dedicated constrained interface.

| Table or family | Required keys and facts |
|---|---|
| users, sessions, memberships | Password hash or IdP subject, opaque session token hash with expiry, membership tenant + user and role. Role checked on every action. |
| programs, policies | Program ID, provider ID, chain adapter and network, asset issuer, local currency and scale, min closing evidence, approved tolerances and quote freshness. Policies are immutable versioned rows. |
| batches, evidence_imports, approved_payments | Batch external reference, source version, immutable input file digest, synthetic/customer label, creator, imported normalized data. Unique batch reference per program and payment ID per batch, provider ref unique per program/provider. Operator evidence and policy or correction writes increment a batch revision within the same transaction. Worker observations belong to a specific run and never mutate the operator evidence revision. |
| chain_operations, chain_links | Normalized successful chain observations and digests. Tenant-scoped uniqueness at observation and assignment. One operation can be linked at most once per tenant. Secrets and mappings are excluded from redacted reads. |
| provider_cashouts, receipt_observations | Append-only normalized records with source, matching ref, actor, source graduation, imported and actual event time, previous revision, observed local minor units, provider gross, fee, net, and cash-out USDC units where known. Scope current projection to highest valid explicit revision. |
| benchmark_observations | Policy fingerprint, asset and fiat, target instant, source and quote instants, decimal rate, response digest, endpoint, quality, credit count and mode. An unusable observation carries typed reason. Improvements are new observations. |
| jobs, runs, row_results | Queue and lease data, target batch revision + input manifest, deterministic output fingerprint, evidence references, row status, recoverable job errors, policy and calculator versions. Results are append-only per run. |
| exceptions, exception_actions | Row issue code, owner, status and reason, actor and creation time. Recompute invalidates resolution when the associated input fingerprint changes. |
| close_versions, audit_events | Frozen run/revision, approval actor, close completeness, exact frozen normalized export projection and SHA-256 digests, predecessor, canonical reason code, timestamp. Application DB role cannot update or delete frozen rows. Enforce retention through a purpose-limited audited procedure. |
| idempotency_keys | Tenant, actor, route scope, idempotency key, request digest and response pointer. Same digest returns original outcome. Different digest returns 409. Store before side effects in the business transaction. |

Use vetted cryptographic libraries for secure random sessions and Argon2id password verification if using local accounts. Bootstrap on a trusted host via stdin and random one-use credentials; set secure HttpOnly same-site cookies, rotate on login, expire/revoke on role changes and log generic failures. Block public self-registration. Verify Origin on writes and enforce CSRF token. Define roles operator, reviewer, admin and auditor. Auditors see only explicit access and export projections, admins manage access, and reviewer is the only event close role. Role composition cannot bypass different-actor checks.

## Calculation and state

For one fully matched cash-out let A be approved local amount, B be market rate × observed converted USDC quantity rounded once, G be committed provider gross, F be recorded fee, and N be corroborated net or explicitly labeled provider-reported net. The components are **A−B**, **B−G**, **F**, **G−F−N**. Their signed sum equals **A−N**. A−B is an approval-to-benchmark difference. It makes no claim about temporal drift or fee causality. N is defined only from an observed PAID provider row in the required currency. Matching independent receipt upgrades its grade. A conflicting receipt or two active cash-out IDs for the same payout suppresses effective N pending resolution and preserves the observations internally. Independent corroboration requires an eligible source registered by the tenant. Metadata imports are evidence assertions with controlled provenance. The app does not independently authenticate a physical receipt through its digest. Received-but-unverified provider net stays labeled.

- The B leg needs usable market observation, known converted amount within verified allocated settlement and compatible currency. An over-allocated converted amount raises an exception and suppresses B. Fee greater than supported gross raises an input evidence exception and suppresses G−F−N. When missing, A−B and B−G are null. A−N, fee and G−F−N are still derivable when respective operands are present. Missing values never coerce to zero.
- Runtime uses opaque distinct states `unobserved`, `provider_pending`, `provider_reported`, `corroborated`, `conflicting`, and `provider_failed`. Delivery evidence grade derives separately from matching and accepted source class. A retryable chain failure or unsupported event remains unverified. All unresolved values remain signed with separate positive exposure, overage and unquantified counts in exports. Currency mixing is prohibited.
- Policy sets `min_evidence`, `residual_tolerance_minor`, and `max_approval_gap_minor` per program. Residual over tolerance, material approved gap, missing required evidence, ambiguous relationships and conflicting sources have explicit reason codes. Review can sign an explained contractual variance with an attached reason and source. It cannot mark facts as corroborated or hide material unknowns.
- Batch tracks `draft` → `ready` after a run at its current revision → `review_requested` for an exact current revision → `closed_complete` or `closed_with_exceptions`. A new import, policy change or correction increments revision, clears the current run pointer, and invalidates open review; new evidence after close requires an operator correction draft referencing predecessor and keeps confirmed close visible. Complete requires current verified settlement, minimum local evidence, no unresolved mandatory discrepancies, and reviewed permitted variances. CMC availability is not a delivery requirement. A reviewer may sign a with-exceptions version with nonempty tracked exceptions, explicit reason, signed positive exposure totals, and unquantified counts. No ambiguous value is asserted. It does not count as completely reconciled.
- Canonical replay scope uses policy ID/version, normalized approved inputs, stable sorted evidence IDs and hashes, resolver and calculator version. `input_digest` uses SHA-256 over canonical JSON (stable key order and decimal strings). Export digests hash the frozen JSON bytes and CSV bytes separately. Store both digests in the close manifest, outside the hashed export bytes. Timestamp and operator identity are metadata when comparing deterministic results. Keep sealed raw import encrypted and retention-limited; no raw evidence belongs in the redacted export.
- Full-product split matching uses separately keyed allocations. Only matched conversion legs contribute, and sum across legs cannot exceed funded quantity without a reviewed exception. Use each leg's actual cash-out time for B, round each leg once, then sum. When records arrive out of order or reverse a prior ledger entry, validate predecessor and remaining amounts, keep original legs, and store signed correcting entries in new revision.

## HTTP contract

All business routes are same-origin JSON at `/api/v1/orgs/{orgId}`; routes below are suffixes. `POST /api/v1/session` logs in with the local credentials or M11 OIDC flow; `DELETE /api/v1/session` revokes. All writes require `Idempotency-Key`, CSRF and appropriate role except login (rate-limited and origin-guarded). An object outside tenant scope yields 404. Missing session 401, role denial 403, schema errors 422, state/replay conflicts 409 and oversized body 413. Response error shape `{code,message,request_id,issues:[{path,code}]}`. Return safe identifiers and no echo of customer data. Lists paginate with opaque cursor and emit counts under the same authorized scope. Use request IDs for polling and redacted logs.

| Method and route | Role and semantics |
|---|---|
| GET /programs, GET /batches | Scoped operator/reviewer/admin, filtered and cursor-paged. Auditor uses assigned exports. |
| POST /batches | Operator imports approved batch contract. Resolve program_ref and batch_ref in tenant scope. Create or append a draft approved revision using expected_batch_revision. 201 plus ID and revision, or prior success on replay. |
| POST /batches/{id}/evidence/{kind} | Operator sends provider or receipts document, required expected revision. 201 with row counts and new revision. No partial write on structural invalidity. Semantically conflicting valid observations are recorded and flagged. |
| POST /batches/{id}/runs | Operator supplies expected_revision. Return the current completed or queued run for an ordinary replay. A new fetch for the same revision needs refresh_observations=true and atomically clears any pending review and current-run pointer before queueing. Closed state requires a correction first. Return 202 with run job ID. |
| GET /batches/{id}, GET /batches/{id}/runs/{runId} | Scoped summary and program policy, selected input revision, progress/result, counts, permitted evidence projection. |
| GET /batches/{id}/rows/{rowId} | Authorized row drill-down and evidence, paginated timeline. Restrict raw references to authorized internal roles. |
| POST /batches/{id}/rows/{rowId}/actions | Assign, propose resolution, or request supporting record. Body action, expected revision and reason, owner for assign. 201 plus versioned event. |
| POST /batches/{id}/review-requests | Operator requests review. Body run_id, expected revision and digest. 201. |
| POST /batches/{id}/closes | Reviewer submits review_request_id, expected revision, intended complete/with-exceptions state and required reasons. 201 with close ID/version and export digest. |
| POST /batches/{id}/corrections | Operator creates next draft from supplied close ID and reason. 201 with correction draft and unchanged prior close URI. |
| GET /batches/{id}/closes/{closeId}/export?format=json\|csv | Authorized reviewer/operator or scoped auditor. Stable bytes for immutable version, safe filename and no customer data cache. |

## Sequence, retries and security

```mermaid
sequenceDiagram
  participant O as Operator
  participant A as Web API
  participant D as Postgres
  participant W as Worker
  participant P as Horizon and CMC
  participant R as Reviewer
  O->>A: Import approved batch and evidence files
  A->>D: Validate and commit revision
  O->>A: Start reconciliation at revision
  A->>D: Enqueue immutable input reference
  W->>D: Claim with lease and fencing token
  W->>P: Verify transaction and retrieve dated quote
  W->>D: Save observations and results if lease and revision match
  O->>A: Request review of exact result
  R->>A: Approve with expected revision
  A->>D: Lock batch and atomically freeze report
  R->>A: Read redacted export by close version
```

Postgres jobs use SKIP LOCKED leases, token fences and bounded retries. Lease expires after 60 seconds, heartbeat every 15 seconds, maximum four attempts and a 24-hour retry horizon. Store safe error categories. Remote fetches use 8-second request deadlines, bounded payloads, host allowlists and a global quota budget persisted while sharing a key. Exponential retry with jitter for transient network, 429 and 5xx, respecting bounded Retry-After. Retry authorization failure only after configuration changes. Do not hold a DB transaction open during a network call. At persistence, lock the batch then compare revision plus lease token and active run ID. During review request and approval compare the selected run ID with the current successful run even if the operator batch revision has not moved. A superseded result cannot move state. Use an atomic transaction for output, audit event and job completion. A duplicate valid request returns the original receipt. A worker crash can repeat read calls without double-counting an observation.

Use transactions and access checks to prevent concurrent import/approval races, CSV export formula injection, SSRF through paging or import URLs, and evidence spoofing. Restrict all outbound paths, forbid upload URLs and redirect on outbound requests, bound document payload to 5 MiB, 5,000 rows and explicit UTF-8 input. Construct CSV with a column allowlist and spreadsheet escaping for text beginning with formula characters. Encode user-entered text. Keep logs free of keys, addresses, beneficiary IDs and raw payload. Encrypt storage/backups and separate tenant/role scopes. No raw input CDN, cookie or telemetry. Limit raw imports to policy retention. Design retention and backup restore in M11; ensure deletion obligations and immutable approved snapshots have a documented retention policy before pilot.

## Deploy and operate

Use Compose local Postgres + web + worker, CLI setup and migration tasks, isolated disposable test DB, reference fixtures and external opt-in live probes. Use three deployment services with TLS, least-privilege roles, allowed egress and server-side secrets. Deploy event data under isolated demo tenancy and use fixture sample states only when labeled. Probe /healthz for liveness and /readyz for DB/worker heartbeat without returning identity or credentials. Treat missing integration credentials as degraded benchmark availability. Set fail counts and alert on queue age, stale leases, error frequencies, quota pressure and export denial. Write migration rollback or roll-forward notes, backup/restore rehearsal and evidence manifest at release. See [environment template](08-reference/env.example).
