/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFile } from "node:fs/promises";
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
  processReconcileRun,
  requestReview,
} from "../../packages/db/src/index";
import { withMigratedDatabase } from "./helpers";

delete process.env.CMC_API_KEY;

async function example(name: string) {
  return JSON.parse(await readFile(`docs/build-pack/08-reference/examples/${name}`, "utf8"));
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
      const correction = await asTenant(appUrl, seeded.tenantId, (db) =>
        createCorrection(db, seeded.tenantId, seeded.operatorId, seeded.batchId),
      );
      expect(correction.revision).toBe(4);
    });
  });
});
