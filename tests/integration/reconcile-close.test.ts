/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFile } from "node:fs/promises";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { Client } from "pg";
import { describe, expect, it } from "vitest";
import {
  parseApprovedBatch,
  parseProviderCashouts,
  parseReceiptObservations,
} from "../../packages/contracts/src/imports";
import {
  closeBatch,
  createCorrection,
  createReconcileRun,
  importApprovedBatch,
  importProviderCashouts,
  importReceiptObservations,
  prepareReconcileBenchmarks,
  processReconcileRun,
  requestReview,
} from "../../packages/db/src/index";
import { withMigratedDatabase } from "./helpers";

delete process.env.CMC_API_KEY;

async function example(name: string) {
  return JSON.parse(await readFile(`docs/build-pack/08-reference/examples/${name}`, "utf8"));
}

async function closeExportValidator() {
  const schema = JSON.parse(
    await readFile("docs/build-pack/08-reference/schemas/close-export.schema.json", "utf8"),
  );
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  return ajv.compile(schema);
}
async function asTenant<T>(appUrl: string, tenantId: string, fn: (client: Client) => Promise<T>) {
  const client = new Client({ connectionString: appUrl });
  await client.connect();
  try {
    await client.query("begin");
    await client.query("select set_config('app.tenant_id', $1, true)", [tenantId]);
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
}
async function seed(adminUrl: string, appUrl: string) {
  const admin = new Client({ connectionString: adminUrl });
  await admin.connect();
  try {
    const tenant = (
      await admin.query<any>(
        "insert into tenants (slug,name) values ('run-org','Run Org') returning id",
      )
    ).rows[0];
    const operator = (
      await admin.query<any>(
        "insert into users (email,password_hash,display_name) values ('op-run@example.com','x','Operator') returning id",
      )
    ).rows[0];
    const reviewer = (
      await admin.query<any>(
        "insert into users (email,password_hash,display_name) values ('rev-run@example.com','x','Reviewer') returning id",
      )
    ).rows[0];
    const program = (
      await admin.query<any>(
        "insert into programs (tenant_id,program_ref,provider_id,currency) values ($1,'sample-program','sample-partner','UAH') returning id",
        [tenant.id],
      )
    ).rows[0];
    const policy = JSON.parse(
      await readFile("docs/build-pack/08-reference/examples/program-policy.json", "utf8"),
    );
    await admin.query(
      "insert into policies (tenant_id,program_id,version,policy,fingerprint) values ($1,$2,1,$3::jsonb,'policy-fixture')",
      [tenant.id, program.id, JSON.stringify(policy)],
    );
    const approvedDoc = parseApprovedBatch(await example("approved-batch.json"));
    const providerDoc = parseProviderCashouts(await example("provider-cashouts.json"));
    const receiptsDoc = parseReceiptObservations(await example("receipt-observations.json"));
    const batch = await asTenant(appUrl, tenant.id, (db) =>
      importApprovedBatch(db, tenant.id, operator.id, approvedDoc),
    );
    await asTenant(appUrl, tenant.id, (db) =>
      importProviderCashouts(db, tenant.id, operator.id, batch.batchId, providerDoc),
    );
    await asTenant(appUrl, tenant.id, (db) =>
      importReceiptObservations(db, tenant.id, operator.id, batch.batchId, receiptsDoc),
    );
    return {
      tenantId: tenant.id,
      operatorId: operator.id,
      reviewerId: reviewer.id,
      batchId: batch.batchId,
      revision: 3,
    };
  } finally {
    await admin.end();
  }
}

describe("M03-M06 reconciliation and close", () => {
  it("processes deterministic rows and preserves variance vector", async () => {
    await withMigratedDatabase(async (adminUrl, appUrl) => {
      const seeded = await seed(adminUrl, appUrl);
      const run = await asTenant(appUrl, seeded.tenantId, (db) =>
        createReconcileRun(db, seeded.tenantId, seeded.operatorId, seeded.batchId, seeded.revision),
      );
      const done = await asTenant(appUrl, seeded.tenantId, (db) =>
        processReconcileRun(db, seeded.tenantId, run.runId),
      );
      expect(done.status).toBe("succeeded");
      const rows = await asTenant(
        appUrl,
        seeded.tenantId,
        async (db) =>
          (
            await db.query<any>("select * from row_results where run_id=$1 order by payout_id", [
              run.runId,
            ])
          ).rows,
      );
      expect(rows).toHaveLength(3);
      expect(rows[0].benchmark_minor).toBe("399000");
      expect(rows[1].benchmark_minor).toBe("399000");
      expect(rows[1].residual_minor).toBe("10000");
      expect(rows[1].approval_gap_minor).toBe("25000");
      expect(rows[2].delivery_state).toBe("unobserved");
      const replay = await asTenant(appUrl, seeded.tenantId, (db) =>
        processReconcileRun(db, seeded.tenantId, run.runId),
      );
      expect(replay.replay).toBe(true);
    });
  });

  it("enforces review/maker-checker then exports an immutable redacted close", async () => {
    await withMigratedDatabase(async (adminUrl, appUrl) => {
      const seeded = await seed(adminUrl, appUrl);
      const run = await asTenant(appUrl, seeded.tenantId, (db) =>
        createReconcileRun(db, seeded.tenantId, seeded.operatorId, seeded.batchId, seeded.revision),
      );
      await asTenant(appUrl, seeded.tenantId, (db) =>
        processReconcileRun(db, seeded.tenantId, run.runId),
      );
      await expect(
        asTenant(appUrl, seeded.tenantId, (db) =>
          closeBatch(db, seeded.tenantId, seeded.reviewerId, seeded.batchId, run.runId),
        ),
      ).rejects.toThrow(/review/i);
      await asTenant(appUrl, seeded.tenantId, (db) =>
        requestReview(db, seeded.tenantId, seeded.operatorId, seeded.batchId),
      );
      await expect(
        asTenant(appUrl, seeded.tenantId, (db) =>
          closeBatch(db, seeded.tenantId, seeded.operatorId, seeded.batchId, run.runId),
        ),
      ).rejects.toThrow(/differ/i);
      await expect(
        asTenant(appUrl, seeded.tenantId, (db) =>
          closeBatch(db, seeded.tenantId, seeded.reviewerId, seeded.batchId, run.runId),
        ),
      ).rejects.toThrow(/exception/i);
      await asTenant(appUrl, seeded.tenantId, async (db) => {
        await db.query(
          "update exceptions set state='accepted', acted_by=$1, acted_at=now() where tenant_id=$2 and run_id=$3",
          [seeded.operatorId, seeded.tenantId, run.runId],
        );
      });
      const close = await asTenant(appUrl, seeded.tenantId, (db) =>
        closeBatch(db, seeded.tenantId, seeded.reviewerId, seeded.batchId, run.runId),
      );
      expect(close.status).toBe("closed_with_exceptions");
      expect(close.jsonDigest).toMatch(/^[0-9a-f]{64}$/);
      const firstClose = await asTenant(appUrl, seeded.tenantId, async (db) => {
        const result = await db.query<any>(
          "select id,version,export_json,json_digest from closes where tenant_id=$1 and batch_id=$2",
          [seeded.tenantId, seeded.batchId],
        );
        return result.rows[0];
      });
      const validate = await closeExportValidator();
      expect(validate(firstClose.export_json), JSON.stringify(validate.errors)).toBe(true);
      expect(firstClose.export_json.approved_total_minor).toBe("1200000");
      expect(firstClose.export_json.corroborated_delivered_minor).toBe("775000");
      expect(firstClose.export_json.open_positive_exposure_minor).toBe("25000");
      expect(firstClose.export_json.open_rows).toBe(2);
      expect(firstClose.export_json.unquantified_open_rows).toBe(1);
      expect(firstClose.export_json.rows[0].row_label).toBe("R-0001");
      expect(firstClose.export_json.rows[0]).not.toHaveProperty("payout_id");
      expect(firstClose.export_json.rows[0]).not.toHaveProperty("provider_ref");

      const correction = await asTenant(appUrl, seeded.tenantId, (db) =>
        createCorrection(db, seeded.tenantId, seeded.operatorId, seeded.batchId),
      );
      expect(correction.revision).toBe(4);
      const correctionDoc = parseProviderCashouts(await example("provider-correction.json"));
      const correctedImport = await asTenant(appUrl, seeded.tenantId, (db) =>
        importProviderCashouts(
          db,
          seeded.tenantId,
          seeded.operatorId,
          seeded.batchId,
          correctionDoc,
        ),
      );
      expect(correctedImport.revision).toBe(5);
      const secondRun = await asTenant(appUrl, seeded.tenantId, (db) =>
        createReconcileRun(db, seeded.tenantId, seeded.operatorId, seeded.batchId, 5),
      );
      await asTenant(appUrl, seeded.tenantId, (db) =>
        processReconcileRun(db, seeded.tenantId, secondRun.runId),
      );
      await asTenant(appUrl, seeded.tenantId, async (db) => {
        await db.query(
          "update exceptions set state='accepted', acted_by=$1, acted_at=now() where tenant_id=$2 and run_id=$3",
          [seeded.operatorId, seeded.tenantId, secondRun.runId],
        );
      });
      await asTenant(appUrl, seeded.tenantId, (db) =>
        requestReview(db, seeded.tenantId, seeded.operatorId, seeded.batchId),
      );
      const secondClose = await asTenant(appUrl, seeded.tenantId, (db) =>
        closeBatch(db, seeded.tenantId, seeded.reviewerId, seeded.batchId, secondRun.runId),
      );
      expect(secondClose.version).toBe(2);
      const closeRows = await asTenant(appUrl, seeded.tenantId, async (db) => {
        const result = await db.query<any>(
          "select id,version,supersedes_close_id,corrected_by_close_id,export_json,json_digest from closes where tenant_id=$1 and batch_id=$2 order by version",
          [seeded.tenantId, seeded.batchId],
        );
        return result.rows;
      });
      expect(closeRows).toHaveLength(2);
      expect(closeRows[0].json_digest).toBe(firstClose.json_digest);
      expect(closeRows[0].corrected_by_close_id).toBe(closeRows[1].id);
      expect(closeRows[1].supersedes_close_id).toBe(closeRows[0].id);
      expect(validate(closeRows[1].export_json), JSON.stringify(validate.errors)).toBe(true);
    });
  });

  it("T-024 prefetched same-key CMC calls deduplicate and persist trace", async () => {
    await withMigratedDatabase(async (adminUrl, appUrl) => {
      const seeded = await seed(adminUrl, appUrl);
      const run = await asTenant(appUrl, seeded.tenantId, (db) =>
        createReconcileRun(db, seeded.tenantId, seeded.operatorId, seeded.batchId, 3),
      );
      const originalFetch = globalThis.fetch;
      const originalKey = process.env.CMC_API_KEY;
      let fetchCalls = 0;
      process.env.CMC_API_KEY = "test-key-not-networked";
      globalThis.fetch = async () => {
        fetchCalls += 1;
        return new Response(
          '{"status":{"error_code":0,"credit_count":1},"data":{"id":3408,"amount":1,"last_updated":"2026-12-01T12:00:00.000Z","quote":{"UAH":{"price":45.149205910322486,"last_updated":"2026-12-01T12:00:00.000Z"}}}}',
          { status: 200, headers: { "content-type": "application/json" } },
        );
      };
      let prefetched;
      const readClient = new Client({ connectionString: appUrl });
      await readClient.connect();
      try {
        await readClient.query("select set_config('app.tenant_id', $1, false)", [seeded.tenantId]);
        prefetched = await prepareReconcileBenchmarks(readClient, seeded.tenantId, run.runId);
      } finally {
        await readClient.end();
        globalThis.fetch = originalFetch;
        if (originalKey === undefined) delete process.env.CMC_API_KEY;
        else process.env.CMC_API_KEY = originalKey;
      }
      expect(fetchCalls).toBe(1);
      expect(prefetched.size).toBe(1);

      const processed = await asTenant(appUrl, seeded.tenantId, (db) =>
        processReconcileRun(db, seeded.tenantId, run.runId, { prefetchedBenchmarks: prefetched }),
      );
      expect(processed.status).toBe("succeeded");
      const observations = await asTenant(appUrl, seeded.tenantId, async (db) => {
        const result = await db.query<any>(
          `select payout_id,adapter_mode,credit_count,rate_text,signed_offset_seconds,request_digest,response_digest
           from benchmark_observations where tenant_id=$1 and run_id=$2 order by payout_id`,
          [seeded.tenantId, run.runId],
        );
        return result.rows;
      });
      expect(observations).toHaveLength(2);
      expect(observations[0]).toMatchObject({
        payout_id: "payout-001",
        adapter_mode: "live",
        credit_count: 1,
        rate_text: "45.149205910322486",
        signed_offset_seconds: 0,
      });
      expect(observations[1]).toMatchObject({
        payout_id: "payout-002",
        adapter_mode: "cache",
        credit_count: 0,
        rate_text: "45.149205910322486",
      });
      expect(observations[0].request_digest).toMatch(/^[0-9a-f]{64}$/);
      expect(observations[0].response_digest).toMatch(/^[0-9a-f]{64}$/);
    });
  });

  it("T-031 newer evidence prevents stale queued run publication", async () => {
    await withMigratedDatabase(async (adminUrl, appUrl) => {
      const seeded = await seed(adminUrl, appUrl);
      const run = await asTenant(appUrl, seeded.tenantId, (db) =>
        createReconcileRun(db, seeded.tenantId, seeded.operatorId, seeded.batchId, 3),
      );
      const correctionDoc = parseProviderCashouts(await example("provider-correction.json"));
      correctionDoc.expected_batch_revision = 3;
      correctionDoc.rows[0].revision = 2;
      const imported = await asTenant(appUrl, seeded.tenantId, (db) =>
        importProviderCashouts(
          db,
          seeded.tenantId,
          seeded.operatorId,
          seeded.batchId,
          correctionDoc,
        ),
      );
      expect(imported.revision).toBe(4);
      await expect(
        asTenant(appUrl, seeded.tenantId, (db) =>
          processReconcileRun(db, seeded.tenantId, run.runId),
        ),
      ).rejects.toMatchObject({ code: "STALE_RUN" });
      const batchState = await asTenant(appUrl, seeded.tenantId, async (db) => {
        const result = await db.query<any>(
          "select status,current_run_id from batches where tenant_id=$1 and id=$2",
          [seeded.tenantId, seeded.batchId],
        );
        return result.rows[0];
      });
      expect(batchState.current_run_id).toBeNull();
    });
  });
});
