/* eslint-disable @typescript-eslint/no-explicit-any */
import { createHash, randomUUID } from "node:crypto";
import {
  fetchCmcConversion,
  fixtureBenchmark,
  verifySyntheticChain,
  type NormalizedBenchmark,
} from "@cashout-close/adapters";
import { reconcileRow, sha256Canonical } from "@cashout-close/domain";
import type { Queryable } from "./types.js";

export class RunError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 409,
  ) {
    super(message);
  }
}

function n(value: unknown): bigint | null {
  if (value === null || value === undefined) return null;
  return BigInt(String(value));
}

async function batch(db: Queryable, tenantId: string, batchId: string) {
  const result = await db.query<any>("select * from batches where tenant_id=$1 and id=$2", [
    tenantId,
    batchId,
  ]);
  if (!result.rows[0]) throw new RunError("BATCH_NOT_FOUND", "Batch was not found.", 404);
  return result.rows[0];
}

async function batchForUpdate(db: Queryable, tenantId: string, batchId: string) {
  const result = await db.query<any>(
    "select * from batches where tenant_id=$1 and id=$2 for update",
    [tenantId, batchId],
  );
  if (!result.rows[0]) throw new RunError("BATCH_NOT_FOUND", "Batch was not found.", 404);
  return result.rows[0];
}

async function policyForBatch(db: Queryable, tenantId: string, batchRow: any) {
  const result = await db.query<any>(
    `select policy, fingerprint from policies where tenant_id=$1 and program_id=$2 order by version desc limit 1`,
    [tenantId, batchRow.program_id],
  );
  if (!result.rows[0]) throw new RunError("POLICY_NOT_FOUND", "Program policy is missing.", 422);
  return result.rows[0];
}

export async function createReconcileRun(
  db: Queryable,
  tenantId: string,
  actorId: string,
  batchId: string,
  expectedRevision: number,
) {
  const b = await batch(db, tenantId, batchId);
  if (b.revision !== expectedRevision)
    throw new RunError("REVISION_CONFLICT", "Evidence changed. Use the latest batch revision.");
  if (b.status === "closed_complete" || b.status === "closed_with_exceptions")
    throw new RunError("BATCH_CLOSED", "Closed batches require correction before reconciliation.");
  const approved = await db.query<any>(
    "select * from approved_payments where tenant_id=$1 and batch_id=$2 and active=true order by payout_id",
    [tenantId, batchId],
  );
  if (!approved.rowCount)
    throw new RunError(
      "NO_APPROVED_ROWS",
      "Approved evidence is required before reconciliation.",
      422,
    );
  const provider = await db.query<any>(
    "select * from provider_cashouts where tenant_id=$1 and batch_id=$2 order by payout_id, cashout_id, revision",
    [tenantId, batchId],
  );
  const receipts = await db.query<any>(
    "select * from receipt_observations where tenant_id=$1 and batch_id=$2 order by receipt_id, revision",
    [tenantId, batchId],
  );
  const inputDigest = sha256Canonical({
    batchId,
    revision: b.revision,
    approved: approved.rows,
    provider: provider.rows,
    receipts: receipts.rows,
  });
  const policy = await policyForBatch(db, tenantId, b);
  const inserted = await db.query<any>(
    `insert into runs (tenant_id,batch_id,batch_revision,status,input_digest,policy_fingerprint,created_by)
     values ($1,$2,$3,'queued',$4,$5,$6)
     on conflict (tenant_id,batch_id,input_digest) do update set input_digest=excluded.input_digest
     returning id,status,(xmax=0) as created`,
    [tenantId, batchId, b.revision, inputDigest, policy.fingerprint, actorId],
  );
  const row = inserted.rows[0];
  if (!row.created) {
    const existing = await db.query<any>(
      "select id,status from runs where tenant_id=$1 and id=$2",
      [tenantId, row.id],
    );
    return {
      runId: existing.rows[0].id,
      status: existing.rows[0].status,
      inputDigest,
      replay: true,
    };
  }
  await db.query(
    "update batches set current_run_id=$1,updated_at=now() where tenant_id=$2 and id=$3",
    [row.id, tenantId, batchId],
  );
  return { runId: row.id, status: "queued", inputDigest, replay: false };
}

async function latestBy<T extends { revision: number; conflict: boolean }>(
  rows: T[],
  key: (row: T) => string,
) {
  const map = new Map<string, T>();
  const conflicts = new Set<string>();
  for (const row of rows) {
    const k = key(row);
    if (row.conflict) conflicts.add(k);
    if (!row.conflict && (!map.has(k) || row.revision > map.get(k)!.revision)) map.set(k, row);
  }
  return { map, conflicts };
}

export type PrefetchedBenchmarks = Map<string, NormalizedBenchmark>;

function unavailableBenchmark(reason: string): NormalizedBenchmark {
  return {
    status: "unusable",
    reason,
    rate: null,
    baseAt: null,
    quoteAt: null,
    creditCount: 0,
  };
}

function benchmarkCacheKey(assetId: unknown, currency: string, targetAt: string) {
  return `${assetId}:${currency}:${targetAt}`;
}

export async function prepareReconcileBenchmarks(
  db: Queryable,
  tenantId: string,
  runId: string,
): Promise<PrefetchedBenchmarks> {
  const prefetched: PrefetchedBenchmarks = new Map();
  if (!process.env.CMC_API_KEY) return prefetched;
  const runResult = await db.query<any>("select * from runs where tenant_id=$1 and id=$2", [
    tenantId,
    runId,
  ]);
  const run = runResult.rows[0];
  if (!run) throw new RunError("RUN_NOT_FOUND", "Run was not found.", 404);
  const b = await batch(db, tenantId, run.batch_id);
  const policyRow = await policyForBatch(db, tenantId, b);
  const policy = policyRow.policy as Record<string, string>;
  const approved = await db.query<any>(
    "select payout_id,expected_provider_ref from approved_payments where tenant_id=$1 and batch_id=$2 and active=true order by payout_id",
    [tenantId, run.batch_id],
  );
  const providerRows = (
    await db.query<any>(
      "select * from provider_cashouts where tenant_id=$1 and batch_id=$2 order by payout_id,cashout_id,revision",
      [tenantId, run.batch_id],
    )
  ).rows;
  const provider = await latestBy(providerRows, (row) => `${row.payout_id}:${row.cashout_id}`);
  const targets = new Map<string, string>();
  for (const row of approved.rows) {
    const providerKey = `${row.payout_id}:`;
    const candidates = Array.from(provider.map.keys()).filter(
      (key) =>
        key.startsWith(providerKey) &&
        provider.map.get(key)?.provider_ref === row.expected_provider_ref,
    );
    const cashout = candidates.length ? provider.map.get(candidates[0]!) : undefined;
    if (!cashout) continue;
    const targetAt = new Date(cashout.event_at).toISOString();
    targets.set(benchmarkCacheKey(policy.cmc_asset_id, b.currency, targetAt), targetAt);
  }

  const creditLimit = Number(process.env.CMC_APP_DAILY_CREDIT_GUARD ?? "1000");
  const requestLimit = Number(process.env.CMC_APP_REQUEST_LIMIT_PER_MINUTE ?? "30");
  const usedResult = await db.query<{ used: string }>(
    "select coalesce(sum(credit_count),0)::text as used from benchmark_observations where tenant_id=$1 and created_at >= date_trunc('day', now())",
    [tenantId],
  );
  const minuteResult = await db.query<{ count: string }>(
    "select count(*)::text as count from benchmark_observations where tenant_id=$1 and adapter_mode='live' and created_at >= now() - interval '1 minute'",
    [tenantId],
  );
  let remainingCredits = Math.max(0, creditLimit - Number(usedResult.rows[0]?.used ?? "0"));
  let remainingRequests = Math.max(0, requestLimit - Number(minuteResult.rows[0]?.count ?? "0"));
  for (const [cacheKey, targetAt] of targets) {
    if (remainingCredits <= 0) {
      prefetched.set(cacheKey, unavailableBenchmark("CMC_BUDGET_EXHAUSTED"));
      continue;
    }
    if (remainingRequests <= 0) {
      prefetched.set(cacheKey, unavailableBenchmark("CMC_RATE_LIMITED"));
      continue;
    }
    const benchmark = await fetchCmcConversion({
      apiKey: process.env.CMC_API_KEY,
      assetId: Number(policy.cmc_asset_id),
      currency: b.currency,
      targetAt,
      maxOffsetSeconds: Number(policy.max_quote_offset_seconds ?? 300),
    });
    prefetched.set(cacheKey, benchmark);
    remainingRequests -= 1;
    if (benchmark.creditCount && benchmark.creditCount > 0)
      remainingCredits -= benchmark.creditCount;
  }
  return prefetched;
}

export async function markReconcileRunFailed(
  db: Queryable,
  tenantId: string,
  runId: string,
  code: string,
  message: string,
) {
  await db.query(
    "update runs set status='failed',error_code=$3,error_message=left($4,300),completed_at=now() where tenant_id=$1 and id=$2 and status in ('queued','running')",
    [tenantId, runId, code, message],
  );
}

export async function processReconcileRun(
  db: Queryable,
  tenantId: string,
  runId: string,
  options: { prefetchedBenchmarks?: PrefetchedBenchmarks } = {},
) {
  const runResult = await db.query<any>(
    "select * from runs where tenant_id=$1 and id=$2 for update",
    [tenantId, runId],
  );
  const run = runResult.rows[0];
  if (!run) throw new RunError("RUN_NOT_FOUND", "Run was not found.", 404);
  if (run.status === "succeeded") return { runId, status: "succeeded", replay: true };
  await db.query(
    "update runs set status='running',started_at=coalesce(started_at,now()) where tenant_id=$1 and id=$2",
    [tenantId, runId],
  );
  const b = await batchForUpdate(db, tenantId, run.batch_id);
  if (run.batch_revision !== b.revision)
    throw new RunError(
      "STALE_RUN",
      "Evidence changed after this run was queued. Create a new reconciliation run.",
      409,
    );
  const policyRow = await policyForBatch(db, tenantId, b);
  const policy = policyRow.policy as Record<string, string>;
  const approved = await db.query<any>(
    "select * from approved_payments where tenant_id=$1 and batch_id=$2 and active=true order by payout_id",
    [tenantId, run.batch_id],
  );
  const providerRows = (
    await db.query<any>(
      "select * from provider_cashouts where tenant_id=$1 and batch_id=$2 order by payout_id,cashout_id,revision",
      [tenantId, run.batch_id],
    )
  ).rows;
  const receiptRows = (
    await db.query<any>(
      "select * from receipt_observations where tenant_id=$1 and batch_id=$2 order by receipt_id,revision",
      [tenantId, run.batch_id],
    )
  ).rows;
  const provider = await latestBy(providerRows, (row) => `${row.payout_id}:${row.cashout_id}`);
  const receipts = await latestBy(receiptRows, (row) => `${row.payout_id}:${row.cashout_id}`);

  await db.query("delete from row_results where tenant_id=$1 and run_id=$2", [tenantId, runId]);
  await db.query("delete from exceptions where tenant_id=$1 and run_id=$2", [tenantId, runId]);
  const rowOutputs: any[] = [];
  const benchmarkCache: PrefetchedBenchmarks = new Map();
  for (const row of approved.rows) {
    const chainResult = verifySyntheticChain(
      {
        network: row.network,
        transaction_hash: row.transaction_hash,
        operation_id: row.operation_id,
        payer: row.payer,
        destination: row.destination,
        expected_usdc_atomic: String(row.expected_usdc_atomic),
      },
      policy.issuer,
    );
    await db.query(
      `insert into chain_observations
       (tenant_id,batch_id,payout_id,network,transaction_hash,operation_id,verified,failure_reason,amount_atomic,observed_at,operation_type,adapter_mode,raw_digest)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       on conflict (tenant_id,batch_id,payout_id,network,transaction_hash,operation_id) do nothing`,
      [
        tenantId,
        run.batch_id,
        row.payout_id,
        row.network,
        row.transaction_hash,
        row.operation_id,
        chainResult.verified,
        chainResult.reason,
        chainResult.amountAtomic,
        chainResult.observedAt,
        chainResult.operationType,
        b.classification === "SYNTHETIC" ? "fixture" : "unimplemented",
        sha256Canonical(chainResult.digestInput),
      ],
    );

    const providerKey = `${row.payout_id}:`;
    const candidates = Array.from(provider.map.keys()).filter(
      (key) =>
        key.startsWith(providerKey) &&
        provider.map.get(key)?.provider_ref === row.expected_provider_ref,
    );
    const cashout = candidates.length ? provider.map.get(candidates[0]!) : undefined;
    const receipt = cashout
      ? receipts.map.get(`${row.payout_id}:${cashout.cashout_id}`)
      : undefined;
    const evidenceConflict =
      candidates.some((key) => provider.conflicts.has(key)) ||
      (cashout ? receipts.conflicts.has(`${row.payout_id}:${cashout.cashout_id}`) : false);
    let benchmark: ReturnType<typeof fixtureBenchmark> | null = null;
    let benchmarkMode = "unavailable";
    if (cashout) {
      const targetAt = new Date(cashout.event_at).toISOString();
      benchmarkMode = "fixture";
      const cacheKey = benchmarkCacheKey(policy.cmc_asset_id, b.currency, targetAt);
      const cachedBenchmark = benchmarkCache.get(cacheKey);
      if (cachedBenchmark) {
        benchmark = { ...cachedBenchmark, creditCount: 0 };
        benchmarkMode = "cache";
      } else if (options.prefetchedBenchmarks?.has(cacheKey)) {
        benchmark = options.prefetchedBenchmarks.get(cacheKey)!;
        benchmarkCache.set(cacheKey, benchmark);
        benchmarkMode =
          benchmark.reason?.startsWith("CMC_") && benchmark.status === "unusable"
            ? "unavailable"
            : "live";
      } else if (process.env.CMC_API_KEY) {
        benchmark = unavailableBenchmark("CMC_NOT_PREFETCHED");
        benchmarkMode = "unavailable";
      } else {
        benchmark = fixtureBenchmark(targetAt);
      }
      await db.query(
        `insert into benchmark_observations
         (tenant_id,batch_id,payout_id,run_id,asset_id,currency,target_at,base_at,quote_at,rate,rate_text,status,failure_reason,adapter_mode,credit_count,signed_offset_seconds,request_digest,response_digest)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
         on conflict (tenant_id,batch_id,payout_id,target_at,run_id) where run_id is not null do nothing`,
        [
          tenantId,
          run.batch_id,
          row.payout_id,
          runId,
          Number(policy.cmc_asset_id),
          b.currency,
          cashout.event_at,
          benchmark.baseAt,
          benchmark.quoteAt,
          benchmark.rate,
          benchmark.rate,
          benchmark.status,
          benchmark.reason,
          benchmarkMode,
          benchmark.creditCount,
          benchmark.signedOffsetSeconds ?? null,
          sha256Canonical({
            endpoint: "/v2/tools/price-conversion",
            amount: "1",
            assetId: Number(policy.cmc_asset_id),
            currency: b.currency,
            targetAt,
          }),
          benchmark.responseDigest ?? null,
        ],
      );
    }
    const providerNet = cashout ? n(cashout.net_local_minor) : null;
    const receiptNet = receipt ? n(receipt.net_local_minor) : null;
    const receiptMatches =
      providerNet !== null && receiptNet !== null && providerNet === receiptNet;
    let deliveryState: any = "unobserved";
    if (evidenceConflict || (cashout && receipt && !receiptMatches)) deliveryState = "conflicting";
    else if (cashout?.status === "PENDING") deliveryState = "provider_pending";
    else if (cashout?.status === "FAILED") deliveryState = "provider_failed";
    else if (cashout?.status === "PAID" && receiptMatches) deliveryState = "corroborated";
    else if (cashout?.status === "PAID") deliveryState = "provider_reported";
    const netForMath = deliveryState === "conflicting" || evidenceConflict ? null : providerNet;
    const output = reconcileRow({
      approvedMinor: BigInt(String(row.approved_local_minor)),
      convertedUsdcAtomic: n(chainResult.amountAtomic),
      benchmarkRate: benchmark?.status === "usable" ? benchmark.rate : null,
      grossMinor: cashout ? n(cashout.gross_local_minor) : null,
      feeMinor: cashout ? n(cashout.fee_local_minor) : null,
      netMinor: netForMath,
      settlementVerified: chainResult.verified,
      deliveryState,
      evidenceConflict: evidenceConflict || deliveryState === "conflicting",
      residualToleranceMinor: BigInt(policy.residual_tolerance_minor ?? "100"),
      maxApprovalGapMinor: BigInt(policy.max_approval_gap_minor ?? "30000"),
      fiatScale: Number(policy.fiat_scale ?? 2),
      assetScale: Number(policy.asset_scale ?? 7),
    });
    const explanation = {
      approved_minus_benchmark: output.approvalToBenchmarkMinor?.toString() ?? null,
      benchmark_minus_gross: output.benchmarkToGrossMinor?.toString() ?? null,
      residual_formula: "gross - fee - net",
      evidence_state: deliveryState,
      benchmark_source: benchmark
        ? benchmarkMode === "live"
          ? "authenticated CMC live"
          : benchmarkMode === "cache"
            ? "authenticated CMC in-run cache"
            : "synthetic CMC fixture"
        : "unavailable",
      settlement_source: "synthetic Horizon fixture",
    };
    await db.query(
      `insert into row_results
       (tenant_id,run_id,batch_id,payout_id,provider_ref,approved_minor,settlement_status,delivery_state,benchmark_minor,
        approval_to_benchmark_minor,benchmark_to_gross_minor,gross_minor,fee_minor,net_minor,residual_minor,approval_gap_minor,reasons,explanation)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb,$18::jsonb)`,
      [
        tenantId,
        runId,
        run.batch_id,
        row.payout_id,
        row.expected_provider_ref,
        String(row.approved_local_minor),
        chainResult.verified ? "verified" : "unverified",
        deliveryState,
        output.benchmarkMinor?.toString() ?? null,
        output.approvalToBenchmarkMinor?.toString() ?? null,
        output.benchmarkToGrossMinor?.toString() ?? null,
        cashout?.gross_local_minor ?? null,
        cashout?.fee_local_minor ?? null,
        netForMath?.toString() ?? null,
        output.residualMinor?.toString() ?? null,
        output.approvalGapMinor?.toString() ?? null,
        JSON.stringify(output.reasons),
        JSON.stringify(explanation),
      ],
    );
    for (const reason of output.reasons) {
      await db.query(
        `insert into exceptions (tenant_id,run_id,batch_id,payout_id,reason_code) values ($1,$2,$3,$4,$5)
         on conflict (tenant_id,run_id,payout_id,reason_code) do nothing`,
        [tenantId, runId, run.batch_id, row.payout_id, reason],
      );
    }
    rowOutputs.push({
      payout_id: row.payout_id,
      state: deliveryState,
      reasons: output.reasons,
      net: netForMath?.toString() ?? null,
    });
  }
  const outputDigest = sha256Canonical(rowOutputs);
  await db.query(
    "update runs set status='succeeded',output_digest=$1,completed_at=now() where tenant_id=$2 and id=$3",
    [outputDigest, tenantId, runId],
  );
  await db.query(
    "update batches set status='ready',current_run_id=$1,updated_at=now() where tenant_id=$2 and id=$3",
    [runId, tenantId, run.batch_id],
  );
  return { runId, status: "succeeded", outputDigest, replay: false };
}

export async function requestReview(
  db: Queryable,
  tenantId: string,
  actorId: string,
  batchId: string,
) {
  const b = await batch(db, tenantId, batchId);
  if (!b.current_run_id)
    throw new RunError("RUN_REQUIRED", "A succeeded reconciliation run is required.", 422);
  await db.query(
    "insert into review_decisions (tenant_id,batch_id,run_id,action,actor_id) values ($1,$2,$3,'request_review',$4)",
    [tenantId, batchId, b.current_run_id, actorId],
  );
  await db.query(
    "update batches set status='review_requested',updated_at=now() where tenant_id=$1 and id=$2",
    [tenantId, batchId],
  );
  return { status: "review_requested" };
}

function csvEscape(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function closeBatch(
  db: Queryable,
  tenantId: string,
  actorId: string,
  batchId: string,
  expectedRunId: string,
) {
  const b = await batchForUpdate(db, tenantId, batchId);
  if (!b.current_run_id || b.current_run_id !== expectedRunId)
    throw new RunError("RUN_MISMATCH", "Close requires the current succeeded run.");
  if (b.status !== "review_requested")
    throw new RunError("REVIEW_REQUIRED", "Request reviewer approval before close.", 422);
  const run = (
    await db.query<any>("select * from runs where tenant_id=$1 and id=$2", [
      tenantId,
      expectedRunId,
    ])
  ).rows[0];
  if (!run || run.status !== "succeeded")
    throw new RunError("RUN_INCOMPLETE", "Run must be succeeded before close.", 422);
  if (run.batch_revision !== b.revision)
    throw new RunError(
      "STALE_RUN",
      "Evidence changed after this run. Reconcile again before close.",
      409,
    );
  if (run.created_by === actorId)
    throw new RunError(
      "MAKER_CHECKER",
      "The reviewer who closes a batch must differ from the run creator.",
      403,
    );
  const rows = (
    await db.query<any>(
      "select * from row_results where tenant_id=$1 and run_id=$2 order by payout_id",
      [tenantId, expectedRunId],
    )
  ).rows;
  const openExceptions = await db.query<{ count: string }>(
    "select count(*)::text as count from exceptions where tenant_id=$1 and run_id=$2 and state in ('open','assigned')",
    [tenantId, expectedRunId],
  );
  if (BigInt(openExceptions.rows[0]?.count ?? "0") > 0n) {
    throw new RunError("EXCEPTIONS_OPEN", "Assign or accept every exception before close.", 422);
  }

  const predecessor = b.correction_of_close_id
    ? (
        await db.query<any>("select id,version from closes where tenant_id=$1 and id=$2", [
          tenantId,
          b.correction_of_close_id,
        ])
      ).rows[0]
    : null;
  const closeId = randomUUID();
  const version = predecessor ? Number(predecessor.version) + 1 : 1;
  const closedAt = new Date().toISOString();
  const status = rows.some((row) => (row.reasons as string[]).length > 0)
    ? "closed_with_exceptions"
    : "closed_complete";

  const exportRows = rows.map((row, index) => {
    const reasons = row.reasons as string[];
    const approvalGap = row.approval_gap_minor === null ? null : String(row.approval_gap_minor);
    return {
      row_label: `R-${String(index + 1).padStart(4, "0")}`,
      approved_minor: String(row.approved_minor),
      observed_net_minor: row.net_minor === null ? null : String(row.net_minor),
      delivery_state: row.delivery_state,
      evidence_grade:
        row.delivery_state === "corroborated"
          ? "corroborated"
          : row.delivery_state === "provider_reported"
            ? "provider_reported"
            : "none",
      approval_gap_minor: approvalGap,
      resolution_status:
        reasons.length === 0 ? "resolved" : approvalGap === null ? "unquantified" : "open",
      reason_codes: reasons,
    };
  });

  const sum = (values: Array<bigint | null>) =>
    values.reduce<bigint>((acc, value) => acc + (value ?? 0n), 0n);
  const gaps = rows.map((row) =>
    row.approval_gap_minor === null ? null : BigInt(String(row.approval_gap_minor)),
  );
  const openIndexes = rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => (row.reasons as string[]).length > 0)
    .map(({ index }) => index);
  const exportJson = {
    schema_version: 1,
    close_id: closeId,
    version,
    supersedes_close_id: predecessor?.id ?? null,
    closed_at: closedAt,
    status,
    classification: b.classification,
    currency: b.currency,
    approved_total_minor: sum(rows.map((row) => BigInt(String(row.approved_minor)))).toString(),
    provider_only_delivered_minor: sum(
      rows.map((row) =>
        row.delivery_state === "provider_reported" && row.net_minor !== null
          ? BigInt(String(row.net_minor))
          : 0n,
      ),
    ).toString(),
    corroborated_delivered_minor: sum(
      rows.map((row) =>
        row.delivery_state === "corroborated" && row.net_minor !== null
          ? BigInt(String(row.net_minor))
          : 0n,
      ),
    ).toString(),
    open_positive_exposure_minor: openIndexes
      .reduce<bigint>((acc, index) => {
        const gap = gaps[index] ?? 0n;
        return acc + (gap > 0n ? gap : 0n);
      }, 0n)
      .toString(),
    open_overage_minor: openIndexes
      .reduce<bigint>((acc, index) => {
        const gap = gaps[index] ?? 0n;
        return acc + (gap < 0n ? -gap : 0n);
      }, 0n)
      .toString(),
    net_gap_on_observed_rows_minor: sum(gaps).toString(),
    approved_rows: rows.length,
    provider_only_rows: rows.filter((row) => row.delivery_state === "provider_reported").length,
    corroborated_rows: rows.filter((row) => row.delivery_state === "corroborated").length,
    open_rows: openIndexes.length,
    unquantified_open_rows: rows.filter(
      (row) => (row.reasons as string[]).length > 0 && row.approval_gap_minor === null,
    ).length,
    rows: exportRows,
  };

  const header = [
    "row_label",
    "approved_minor",
    "observed_net_minor",
    "delivery_state",
    "evidence_grade",
    "approval_gap_minor",
    "resolution_status",
    "reason_codes",
  ];
  const csv =
    [
      header.join(","),
      ...exportRows.map((row) =>
        header
          .map((key) =>
            csvEscape(
              key === "reason_codes" ? row.reason_codes.join(";") : row[key as keyof typeof row],
            ),
          )
          .join(","),
      ),
    ].join("\n") + "\n";
  const jsonDigest = createHash("sha256").update(JSON.stringify(exportJson)).digest("hex");
  const csvDigest = createHash("sha256").update(csv).digest("hex");
  const rowsDigest = sha256Canonical(exportRows);
  if (predecessor) {
    await db.query("update closes set corrected_by_close_id=$1 where tenant_id=$2 and id=$3", [
      closeId,
      tenantId,
      predecessor.id,
    ]);
  }
  await db.query(
    `insert into closes (tenant_id,id,batch_id,run_id,batch_revision,version,supersedes_close_id,status,export_json,export_csv,json_digest,csv_digest,rows_digest,created_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14)`,
    [
      tenantId,
      closeId,
      batchId,
      expectedRunId,
      b.revision,
      version,
      predecessor?.id ?? null,
      status,
      JSON.stringify(exportJson),
      csv,
      jsonDigest,
      csvDigest,
      rowsDigest,
      actorId,
    ],
  );
  await db.query(
    "insert into review_decisions (tenant_id,batch_id,run_id,action,actor_id) values ($1,$2,$3,'close',$4)",
    [tenantId, batchId, expectedRunId, actorId],
  );
  await db.query(
    "update batches set status=$1,correction_of_close_id=null,updated_at=now() where tenant_id=$2 and id=$3",
    [status, tenantId, batchId],
  );
  return { closeId, status, version, jsonDigest, csvDigest };
}

export async function createCorrection(
  db: Queryable,
  tenantId: string,
  actorId: string,
  batchId: string,
) {
  const b = await batch(db, tenantId, batchId);
  if (b.status !== "closed_complete" && b.status !== "closed_with_exceptions")
    throw new RunError("NOT_CLOSED", "Only closed batches need correction.", 422);
  const activeClose = await db.query<{ id: string }>(
    "select id from closes where tenant_id=$1 and batch_id=$2 and corrected_by_close_id is null order by created_at desc limit 1",
    [tenantId, batchId],
  );
  if (!activeClose.rows[0])
    throw new RunError("CLOSE_NOT_FOUND", "Closed batch export was not found.", 409);
  const result = await db.query<any>(
    "update batches set status='draft',revision=revision+1,current_run_id=null,correction_of_close_id=$3,updated_at=now() where tenant_id=$1 and id=$2 returning revision",
    [tenantId, batchId, activeClose.rows[0].id],
  );
  await db.query(
    "insert into audit_events (tenant_id,actor_id,action,object_type,object_id,metadata) values ($1,$2,'correction_draft_created','batch',$3,$4::jsonb)",
    [tenantId, actorId, batchId, JSON.stringify({ revision: result.rows[0].revision })],
  );
  return { status: "draft", revision: result.rows[0].revision };
}
