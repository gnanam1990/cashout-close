import { sha256Canonical } from "@cashout-close/domain";
import {
  parseApprovedBatch,
  parseProviderCashouts,
  parseReceiptObservations,
  type ApprovedBatch,
  type ProviderCashouts,
  type ReceiptObservations,
} from "@cashout-close/contracts";
import type { Queryable } from "./types.js";

export class IntakeError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 409,
    public issues: Array<{ path: string; code: string }> = [],
  ) {
    super(message);
  }
}

export interface IntakeResult {
  batchId: string;
  importId: string;
  revision: number;
  rowCount: number;
  conflictCount: number;
  replay: boolean;
}

interface BatchRow {
  id: string;
  program_id: string;
  batch_ref: string;
  classification: string;
  currency: string;
  provider_id: string;
  revision: number;
  status: string;
}

function assertCustomerBoundary(classification: string) {
  if (classification === "CUSTOMER" && process.env.ALLOW_CUSTOMER_DATA !== "true") {
    throw new IntakeError(
      "CLASSIFICATION_BOUNDARY",
      "Classification boundary: CUSTOMER evidence requires explicit authorized customer-data configuration.",
      422,
    );
  }
}

async function insertEvidenceImport(
  db: Queryable,
  input: {
    tenantId: string;
    batchId: string;
    kind: "approved" | "provider" | "receipts";
    classification: string;
    payload: unknown;
    rowCount: number;
    conflictCount?: number;
    before: number | null;
    after: number;
    actorId: string;
  },
) {
  const result = await db.query<{ id: string }>(
    `insert into evidence_imports
       (tenant_id, batch_id, kind, classification, source_digest, payload, row_count, conflict_count,
        batch_revision_before, batch_revision_after, created_by)
     values ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11)
     returning id`,
    [
      input.tenantId,
      input.batchId,
      input.kind,
      input.classification,
      sha256Canonical(input.payload),
      JSON.stringify(input.payload),
      input.rowCount,
      input.conflictCount ?? 0,
      input.before,
      input.after,
      input.actorId,
    ],
  );
  return result.rows[0]!.id;
}

async function replayByDigest(
  db: Queryable,
  tenantId: string,
  batchId: string,
  kind: "provider" | "receipts",
  payload: unknown,
) {
  const digest = sha256Canonical(payload);
  const result = await db.query<{
    id: string;
    batch_revision_after: number;
    row_count: number;
    conflict_count: number;
  }>(
    `select id, batch_revision_after, row_count, conflict_count
     from evidence_imports
     where tenant_id = $1 and batch_id = $2 and kind = $3 and source_digest = $4
     order by created_at desc limit 1`,
    [tenantId, batchId, kind, digest],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    batchId,
    importId: row.id,
    revision: row.batch_revision_after,
    rowCount: row.row_count,
    conflictCount: row.conflict_count,
    replay: true,
  } satisfies IntakeResult;
}

async function withIdempotency<T extends Omit<IntakeResult, "replay"> | IntakeResult>(
  db: Queryable,
  input: {
    tenantId: string;
    actorId: string;
    scope: string;
    key: string | undefined;
    payload: unknown;
    execute: () => Promise<T>;
  },
): Promise<T & { replay: boolean }> {
  if (!input.key) {
    const result = await input.execute();
    return { ...result, replay: "replay" in result ? result.replay : false };
  }
  const digest = sha256Canonical(input.payload);
  const inserted = await db.query(
    `insert into idempotency_keys (tenant_id, actor_id, scope, key, request_digest)
     values ($1,$2,$3,$4,$5)
     on conflict (tenant_id, actor_id, scope, key) do nothing
     returning key`,
    [input.tenantId, input.actorId, input.scope, input.key, digest],
  );
  if (inserted.rowCount === 1) {
    const result = await input.execute();
    const response = { ...result, replay: false };
    await db.query(
      `update idempotency_keys
       set status_code = 201, response = $6::jsonb, completed_at = now()
       where tenant_id = $1 and actor_id = $2 and scope = $3 and key = $4 and request_digest = $5`,
      [input.tenantId, input.actorId, input.scope, input.key, digest, JSON.stringify(response)],
    );
    return response as T & { replay: boolean };
  }

  const existing = await db.query<{
    request_digest: string;
    response: (T & { replay?: boolean }) | null;
  }>(
    `select request_digest, response from idempotency_keys
     where tenant_id = $1 and actor_id = $2 and scope = $3 and key = $4`,
    [input.tenantId, input.actorId, input.scope, input.key],
  );
  const row = existing.rows[0];
  if (!row)
    throw new IntakeError("IDEMPOTENCY_IN_PROGRESS", "Idempotent request is already in progress.");
  if (row.request_digest !== digest) {
    throw new IntakeError(
      "IDEMPOTENCY_CONFLICT",
      "Idempotency key was already used with a different payload.",
    );
  }
  if (!row.response)
    throw new IntakeError("IDEMPOTENCY_IN_PROGRESS", "Idempotent request is already in progress.");
  return { ...row.response, replay: true } as T & { replay: boolean };
}

async function programForApproved(db: Queryable, tenantId: string, doc: ApprovedBatch) {
  const program = await db.query<{ id: string; provider_id: string; currency: string }>(
    "select id, provider_id, currency from programs where tenant_id = $1 and program_ref = $2",
    [tenantId, doc.program_ref],
  );
  const row = program.rows[0];
  if (!row)
    throw new IntakeError(
      "PROGRAM_NOT_FOUND",
      "Program reference is not configured for this organization.",
      422,
    );
  if (row.provider_id !== doc.provider_id || row.currency !== doc.currency) {
    throw new IntakeError(
      "PROGRAM_MISMATCH",
      "Approved batch does not match the configured program provider or currency.",
      422,
    );
  }
  const policy = await db.query(
    "select 1 from policies where tenant_id = $1 and program_id = $2 and version = $3",
    [tenantId, row.id, doc.policy_version],
  );
  if (!policy.rowCount) {
    throw new IntakeError(
      "POLICY_NOT_FOUND",
      "Approved batch policy version is not configured.",
      422,
    );
  }
  return row.id;
}

async function loadBatchForUpdate(db: Queryable, tenantId: string, batchId: string) {
  const result = await db.query<BatchRow>(
    `select id, program_id, batch_ref, classification, currency, provider_id, revision, status
     from batches where tenant_id = $1 and id = $2 for update`,
    [tenantId, batchId],
  );
  return result.rows[0] ?? null;
}

function assertOpenBatch(batch: BatchRow) {
  if (batch.status === "closed_complete" || batch.status === "closed_with_exceptions") {
    throw new IntakeError(
      "BATCH_CLOSED",
      "Closed batches require a correction before new evidence.",
      409,
    );
  }
}

async function updateBatchRevision(
  db: Queryable,
  tenantId: string,
  batchId: string,
  expected: number,
) {
  const result = await db.query<{ revision: number }>(
    `update batches
     set revision = revision + 1, status = 'draft', current_run_id = null, updated_at = now()
     where tenant_id = $1 and id = $2 and revision = $3
     returning revision`,
    [tenantId, batchId, expected],
  );
  if (!result.rowCount) {
    throw new IntakeError(
      "REVISION_CONFLICT",
      "Evidence changed. Use the latest batch revision.",
      409,
    );
  }
  return result.rows[0]!.revision;
}

async function importApprovedInner(
  db: Queryable,
  tenantId: string,
  actorId: string,
  doc: ApprovedBatch,
): Promise<IntakeResult> {
  assertCustomerBoundary(doc.classification);
  const programId = await programForApproved(db, tenantId, doc);

  const existing = await db.query<BatchRow>(
    "select id, program_id, batch_ref, classification, currency, provider_id, revision, status from batches where tenant_id = $1 and program_id = $2 and batch_ref = $3 for update",
    [tenantId, programId, doc.batch_ref],
  );
  const batch = existing.rows[0] ?? null;
  if (doc.expected_batch_revision === null && batch) {
    throw new IntakeError("BATCH_EXISTS", "Batch reference already exists.", 409);
  }
  if (doc.expected_batch_revision !== null) {
    if (!batch) throw new IntakeError("BATCH_NOT_FOUND", "Batch reference was not found.", 404);
    assertOpenBatch(batch);
    if (batch.revision !== doc.expected_batch_revision) {
      throw new IntakeError(
        "REVISION_CONFLICT",
        "Evidence changed. Use the latest batch revision.",
        409,
      );
    }
    if (
      batch.classification !== doc.classification ||
      batch.currency !== doc.currency ||
      batch.provider_id !== doc.provider_id
    ) {
      throw new IntakeError(
        "BATCH_MISMATCH",
        "Approved revision does not match the existing batch.",
        422,
      );
    }
  }

  let batchId: string;
  let before: number | null;
  let revision: number;
  if (!batch) {
    const inserted = await db.query<{ id: string; revision: number }>(
      `insert into batches
         (tenant_id, program_id, batch_ref, classification, currency, provider_id, approved_at, revision, status, created_by)
       values ($1,$2,$3,$4,$5,$6,$7,1,'draft',$8)
       returning id, revision`,
      [
        tenantId,
        programId,
        doc.batch_ref,
        doc.classification,
        doc.currency,
        doc.provider_id,
        doc.approved_at,
        actorId,
      ],
    );
    batchId = inserted.rows[0]!.id;
    before = null;
    revision = inserted.rows[0]!.revision;
  } else {
    batchId = batch.id;
    before = batch.revision;
    revision = await updateBatchRevision(db, tenantId, batchId, batch.revision);
    await db.query(
      "update approved_payments set active = false where tenant_id = $1 and batch_id = $2 and active = true",
      [tenantId, batchId],
    );
  }

  const importId = await insertEvidenceImport(db, {
    tenantId,
    batchId,
    kind: "approved",
    classification: doc.classification,
    payload: doc,
    rowCount: doc.rows.length,
    before,
    after: revision,
    actorId,
  });

  const seen = new Set<string>();
  for (const row of doc.rows) {
    if (seen.has(row.payout_id) || seen.has(row.expected_provider_ref)) {
      throw new IntakeError(
        "DUPLICATE_ROW",
        "Approved file contains duplicate payout or provider references.",
        422,
      );
    }
    seen.add(row.payout_id);
    seen.add(row.expected_provider_ref);
    await db.query(
      `insert into approved_payments
         (tenant_id, batch_id, import_id, payout_id, expected_provider_ref, approved_local_minor,
          network, transaction_hash, operation_id, payer, destination, expected_usdc_atomic)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        tenantId,
        batchId,
        importId,
        row.payout_id,
        row.expected_provider_ref,
        row.approved_local_minor,
        row.chain.network,
        row.chain.transaction_hash,
        row.chain.operation_id,
        row.chain.payer,
        row.chain.destination,
        row.chain.expected_usdc_atomic,
      ],
    );
  }

  return {
    batchId,
    importId,
    revision,
    rowCount: doc.rows.length,
    conflictCount: 0,
    replay: false,
  };
}

export async function importApprovedBatch(
  db: Queryable,
  tenantId: string,
  actorId: string,
  input: ApprovedBatch,
  options: { idempotencyKey?: string } = {},
) {
  const doc = parseApprovedBatch(input);
  return withIdempotency(db, {
    tenantId,
    actorId,
    scope: "approved",
    key: options.idempotencyKey,
    payload: doc,
    execute: () => importApprovedInner(db, tenantId, actorId, doc),
  });
}

function revisionConflictReasons(
  revision: number,
  supersedes: number | null,
  currentHighest: number | null,
  duplicateSameRevision: boolean,
) {
  const reasons: string[] = [];
  if (duplicateSameRevision) reasons.push("DUPLICATE_SOURCE_REVISION");
  if (revision === 1 && supersedes !== null) reasons.push("INVALID_FIRST_REVISION");
  if (revision > 1) {
    if (supersedes !== revision - 1) reasons.push("INVALID_SUPERSEDES");
    if (currentHighest !== revision - 1) reasons.push("NONCURRENT_SOURCE_REVISION");
  }
  return reasons;
}

async function importProviderInner(
  db: Queryable,
  tenantId: string,
  actorId: string,
  batchId: string,
  doc: ProviderCashouts,
): Promise<IntakeResult> {
  assertCustomerBoundary(doc.classification);
  const replay = await replayByDigest(db, tenantId, batchId, "provider", doc);
  if (replay) return replay;
  const batch = await loadBatchForUpdate(db, tenantId, batchId);
  if (!batch) throw new IntakeError("BATCH_NOT_FOUND", "Batch was not found.", 404);
  assertOpenBatch(batch);
  if (
    batch.batch_ref !== doc.batch_ref ||
    batch.provider_id !== doc.provider_id ||
    batch.currency !== doc.currency ||
    batch.classification !== doc.classification
  ) {
    throw new IntakeError(
      "BATCH_MISMATCH",
      "Cash-out evidence does not match the target batch.",
      422,
    );
  }
  if (batch.revision !== doc.expected_batch_revision) {
    throw new IntakeError(
      "REVISION_CONFLICT",
      "Evidence changed. Use the latest batch revision.",
      409,
    );
  }

  const seen = new Set<string>();
  for (const row of doc.rows) {
    const key = `${row.payout_id}:${row.cashout_id}:${row.revision}`;
    if (seen.has(key))
      throw new IntakeError("DUPLICATE_ROW", "Cash-out file contains duplicate source rows.", 422);
    seen.add(key);
  }

  const revision = await updateBatchRevision(db, tenantId, batchId, doc.expected_batch_revision);
  const importId = await insertEvidenceImport(db, {
    tenantId,
    batchId,
    kind: "provider",
    classification: doc.classification,
    payload: doc,
    rowCount: doc.rows.length,
    before: doc.expected_batch_revision,
    after: revision,
    actorId,
  });

  let conflictCount = 0;
  for (const row of doc.rows) {
    const approved = await db.query<{ expected_provider_ref: string }>(
      `select expected_provider_ref from approved_payments
       where tenant_id = $1 and batch_id = $2 and payout_id = $3 and active = true`,
      [tenantId, batchId, row.payout_id],
    );
    const reasons: string[] = [];
    if (!approved.rows[0]) reasons.push("UNKNOWN_PAYOUT");
    if (approved.rows[0] && approved.rows[0].expected_provider_ref !== row.provider_ref)
      reasons.push("PROVIDER_REF_CONFLICT");
    if (
      row.gross_local_minor !== null &&
      row.fee_local_minor !== null &&
      BigInt(row.fee_local_minor) > BigInt(row.gross_local_minor)
    ) {
      reasons.push("FEE_EXCEEDS_GROSS");
    }

    const current = await db.query<{ revision: number }>(
      `select revision from provider_cashouts
       where tenant_id = $1 and batch_id = $2 and cashout_id = $3 and conflict = false
       order by revision desc limit 1`,
      [tenantId, batchId, row.cashout_id],
    );
    const sameRevision = await db.query(
      `select 1 from provider_cashouts
       where tenant_id = $1 and batch_id = $2 and cashout_id = $3 and revision = $4 and conflict = false`,
      [tenantId, batchId, row.cashout_id, row.revision],
    );
    reasons.push(
      ...revisionConflictReasons(
        row.revision,
        row.supersedes_revision,
        current.rows[0]?.revision ?? null,
        (sameRevision.rowCount ?? 0) > 0,
      ),
    );

    const conflict = reasons.length > 0;
    if (conflict) conflictCount += 1;
    await db.query(
      `insert into provider_cashouts
         (tenant_id, batch_id, import_id, payout_id, provider_ref, cashout_id, revision, supersedes_revision,
          status, event_at, converted_usdc_atomic, gross_local_minor, fee_local_minor, net_local_minor, conflict, conflict_reason)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [
        tenantId,
        batchId,
        importId,
        row.payout_id,
        row.provider_ref,
        row.cashout_id,
        row.revision,
        row.supersedes_revision,
        row.status,
        row.event_at,
        row.converted_usdc_atomic,
        row.gross_local_minor,
        row.fee_local_minor,
        row.net_local_minor,
        conflict,
        conflict ? reasons.join(",") : null,
      ],
    );
  }

  await db.query(
    "update evidence_imports set conflict_count = $1 where tenant_id = $2 and id = $3",
    [conflictCount, tenantId, importId],
  );
  return { batchId, importId, revision, rowCount: doc.rows.length, conflictCount, replay: false };
}

export async function importProviderCashouts(
  db: Queryable,
  tenantId: string,
  actorId: string,
  batchId: string,
  input: ProviderCashouts,
  options: { idempotencyKey?: string } = {},
) {
  const doc = parseProviderCashouts(input);
  return withIdempotency(db, {
    tenantId,
    actorId,
    scope: `provider:${batchId}`,
    key: options.idempotencyKey,
    payload: doc,
    execute: () => importProviderInner(db, tenantId, actorId, batchId, doc),
  });
}

async function importReceiptsInner(
  db: Queryable,
  tenantId: string,
  actorId: string,
  batchId: string,
  doc: ReceiptObservations,
): Promise<IntakeResult> {
  assertCustomerBoundary(doc.classification);
  const replay = await replayByDigest(db, tenantId, batchId, "receipts", doc);
  if (replay) return replay;
  const batch = await loadBatchForUpdate(db, tenantId, batchId);
  if (!batch) throw new IntakeError("BATCH_NOT_FOUND", "Batch was not found.", 404);
  assertOpenBatch(batch);
  if (
    batch.batch_ref !== doc.batch_ref ||
    batch.provider_id !== doc.provider_id ||
    batch.currency !== doc.currency ||
    batch.classification !== doc.classification
  ) {
    throw new IntakeError(
      "BATCH_MISMATCH",
      "Receipt evidence does not match the target batch.",
      422,
    );
  }
  if (batch.revision !== doc.expected_batch_revision) {
    throw new IntakeError(
      "REVISION_CONFLICT",
      "Evidence changed. Use the latest batch revision.",
      409,
    );
  }

  const seen = new Set<string>();
  for (const row of doc.rows) {
    const key = `${row.receipt_id}:${row.revision}`;
    if (seen.has(key))
      throw new IntakeError("DUPLICATE_ROW", "Receipt file contains duplicate source rows.", 422);
    seen.add(key);
  }

  const revision = await updateBatchRevision(db, tenantId, batchId, doc.expected_batch_revision);
  const importId = await insertEvidenceImport(db, {
    tenantId,
    batchId,
    kind: "receipts",
    classification: doc.classification,
    payload: doc,
    rowCount: doc.rows.length,
    before: doc.expected_batch_revision,
    after: revision,
    actorId,
  });

  let conflictCount = 0;
  for (const row of doc.rows) {
    const approved = await db.query<{ expected_provider_ref: string }>(
      `select expected_provider_ref from approved_payments
       where tenant_id = $1 and batch_id = $2 and payout_id = $3 and active = true`,
      [tenantId, batchId, row.payout_id],
    );
    const reasons: string[] = [];
    if (!approved.rows[0]) reasons.push("UNKNOWN_PAYOUT");
    if (approved.rows[0] && approved.rows[0].expected_provider_ref !== row.provider_ref)
      reasons.push("PROVIDER_REF_CONFLICT");

    const current = await db.query<{ revision: number }>(
      `select revision from receipt_observations
       where tenant_id = $1 and batch_id = $2 and receipt_id = $3 and conflict = false
       order by revision desc limit 1`,
      [tenantId, batchId, row.receipt_id],
    );
    const sameRevision = await db.query(
      `select 1 from receipt_observations
       where tenant_id = $1 and batch_id = $2 and receipt_id = $3 and revision = $4 and conflict = false`,
      [tenantId, batchId, row.receipt_id, row.revision],
    );
    reasons.push(
      ...revisionConflictReasons(
        row.revision,
        row.supersedes_revision,
        current.rows[0]?.revision ?? null,
        (sameRevision.rowCount ?? 0) > 0,
      ),
    );

    const conflict = reasons.length > 0;
    if (conflict) conflictCount += 1;
    await db.query(
      `insert into receipt_observations
         (tenant_id, batch_id, import_id, receipt_id, revision, supersedes_revision, payout_id, provider_ref,
          cashout_id, observed_at, net_local_minor, source_id, source_class, evidence_digest, conflict, conflict_reason)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [
        tenantId,
        batchId,
        importId,
        row.receipt_id,
        row.revision,
        row.supersedes_revision,
        row.payout_id,
        row.provider_ref,
        row.cashout_id,
        row.observed_at,
        row.net_local_minor,
        doc.source_id,
        row.source_class,
        row.evidence_digest,
        conflict,
        conflict ? reasons.join(",") : null,
      ],
    );
  }

  await db.query(
    "update evidence_imports set conflict_count = $1 where tenant_id = $2 and id = $3",
    [conflictCount, tenantId, importId],
  );
  return { batchId, importId, revision, rowCount: doc.rows.length, conflictCount, replay: false };
}

export async function importReceiptObservations(
  db: Queryable,
  tenantId: string,
  actorId: string,
  batchId: string,
  input: ReceiptObservations,
  options: { idempotencyKey?: string } = {},
) {
  const doc = parseReceiptObservations(input);
  return withIdempotency(db, {
    tenantId,
    actorId,
    scope: `receipts:${batchId}`,
    key: options.idempotencyKey,
    payload: doc,
    execute: () => importReceiptsInner(db, tenantId, actorId, batchId, doc),
  });
}
