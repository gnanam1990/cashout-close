import { readFile } from "node:fs/promises";
import { Client } from "pg";
import { describe, expect, it } from "vitest";
import {
  parseApprovedBatch,
  parseProviderCashouts,
  parseReceiptObservations,
} from "../../packages/contracts/src/imports";
import {
  importApprovedBatch,
  importProviderCashouts,
  importReceiptObservations,
} from "../../packages/db/src/intake";
import { withMigratedDatabase } from "./helpers";

async function example(name: string) {
  return JSON.parse(await readFile(`docs/build-pack/08-reference/examples/${name}`, "utf8"));
}

async function seedProgram(adminUrl: string) {
  const client = new Client({ connectionString: adminUrl });
  await client.connect();
  try {
    const tenant = await client.query<{ id: string }>(
      "insert into tenants (slug, name) values ('intake-org', 'Intake Org') returning id",
    );
    const tenantId = tenant.rows[0]!.id;
    const actor = await client.query<{ id: string }>(
      "insert into users (email, password_hash, display_name) values ('intake@example.com', 'x', 'Intake') returning id",
    );
    const actorId = actor.rows[0]!.id;
    const program = await client.query<{ id: string }>(
      "insert into programs (tenant_id, program_ref, provider_id, currency) values ($1, 'sample-program', 'sample-partner', 'UAH') returning id",
      [tenantId],
    );
    await client.query(
      "insert into policies (tenant_id, program_id, version, policy, fingerprint) values ($1, $2, 1, '{}'::jsonb, 'test-policy')",
      [tenantId, program.rows[0]!.id],
    );
    return { tenantId, actorId };
  } finally {
    await client.end();
  }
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

describe("M02 evidence intake", () => {
  it("T-010 bundled examples validate and load in sequence", async () => {
    await withMigratedDatabase(async (adminUrl, appUrl) => {
      const { tenantId, actorId } = await seedProgram(adminUrl);
      const approved = parseApprovedBatch(await example("approved-batch.json"));
      const provider = parseProviderCashouts(await example("provider-cashouts.json"));
      const receipts = parseReceiptObservations(await example("receipt-observations.json"));

      const first = await asTenant(appUrl, tenantId, (client) =>
        importApprovedBatch(client, tenantId, actorId, approved),
      );
      expect(first.revision).toBe(1);
      const second = await asTenant(appUrl, tenantId, (client) =>
        importProviderCashouts(client, tenantId, actorId, first.batchId, provider),
      );
      expect(second.revision).toBe(2);
      const third = await asTenant(appUrl, tenantId, (client) =>
        importReceiptObservations(client, tenantId, actorId, first.batchId, receipts),
      );
      expect(third.revision).toBe(3);

      const counts = await asTenant(appUrl, tenantId, async (client) => {
        const a = await client.query(
          "select count(*)::int count from approved_payments where active = true",
        );
        const p = await client.query("select count(*)::int count from provider_cashouts");
        const r = await client.query("select count(*)::int count from receipt_observations");
        return [a.rows[0]!.count, p.rows[0]!.count, r.rows[0]!.count];
      });
      expect(counts).toEqual([3, 2, 2]);
    });
  });

  it("T-011 invalid files reject atomically", async () => {
    await withMigratedDatabase(async (adminUrl, appUrl) => {
      const { tenantId, actorId } = await seedProgram(adminUrl);
      const approved = parseApprovedBatch(await example("approved-batch.json"));
      const first = await asTenant(appUrl, tenantId, (client) =>
        importApprovedBatch(client, tenantId, actorId, approved),
      );
      const provider = parseProviderCashouts(await example("provider-cashouts.json"));
      provider.rows[0].net_local_minor = null;
      await expect(
        asTenant(appUrl, tenantId, (client) =>
          importProviderCashouts(client, tenantId, actorId, first.batchId, provider),
        ),
      ).rejects.toThrow(/invalid|paid/i);
      const count = await asTenant(appUrl, tenantId, async (client) => {
        const result = await client.query("select count(*)::int count from provider_cashouts");
        return result.rows[0]!.count;
      });
      expect(count).toBe(0);
    });
  });

  it("T-012 identical import retries return same revision and mismatched key conflicts", async () => {
    await withMigratedDatabase(async (adminUrl, appUrl) => {
      const { tenantId, actorId } = await seedProgram(adminUrl);
      const approved = parseApprovedBatch(await example("approved-batch.json"));
      const first = await asTenant(appUrl, tenantId, (client) =>
        importApprovedBatch(client, tenantId, actorId, approved, { idempotencyKey: "same-key" }),
      );
      const replay = await asTenant(appUrl, tenantId, (client) =>
        importApprovedBatch(client, tenantId, actorId, approved, { idempotencyKey: "same-key" }),
      );
      expect(replay.revision).toBe(first.revision);
      expect(replay.replay).toBe(true);
      await expect(
        asTenant(appUrl, tenantId, (client) =>
          importApprovedBatch(
            client,
            tenantId,
            actorId,
            { ...approved, batch_ref: "different-ref" },
            { idempotencyKey: "same-key" },
          ),
        ),
      ).rejects.toThrow(/idempotency/i);
    });
  });

  it("T-013 concurrent evidence writes with same expected revision yield one success", async () => {
    await withMigratedDatabase(async (adminUrl, appUrl) => {
      const { tenantId, actorId } = await seedProgram(adminUrl);
      const approved = parseApprovedBatch(await example("approved-batch.json"));
      const provider = parseProviderCashouts(await example("provider-cashouts.json"));
      const first = await asTenant(appUrl, tenantId, (client) =>
        importApprovedBatch(client, tenantId, actorId, approved),
      );
      const results = await Promise.allSettled([
        asTenant(appUrl, tenantId, (client) =>
          importProviderCashouts(client, tenantId, actorId, first.batchId, provider),
        ),
        asTenant(appUrl, tenantId, (client) =>
          importProviderCashouts(client, tenantId, actorId, first.batchId, provider),
        ),
      ]);
      expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
      expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
    });
  });

  it("T-014 later source revisions append only and old evidence remains immutable", async () => {
    await withMigratedDatabase(async (adminUrl, appUrl) => {
      const { tenantId, actorId } = await seedProgram(adminUrl);
      const approved = parseApprovedBatch(await example("approved-batch.json"));
      const provider = parseProviderCashouts(await example("provider-cashouts.json"));
      const correction = parseProviderCashouts(await example("provider-correction.json"));
      const first = await asTenant(appUrl, tenantId, (client) =>
        importApprovedBatch(client, tenantId, actorId, approved),
      );
      await asTenant(appUrl, tenantId, (client) =>
        importProviderCashouts(client, tenantId, actorId, first.batchId, provider),
      );
      const correctionInput = { ...correction, expected_batch_revision: 2 };
      const corrected = await asTenant(appUrl, tenantId, (client) =>
        importProviderCashouts(client, tenantId, actorId, first.batchId, correctionInput as never),
      );
      expect(corrected.revision).toBe(3);
      const rows = await asTenant(appUrl, tenantId, async (client) => {
        const result = await client.query(
          "select revision, fee_local_minor::text from provider_cashouts where cashout_id = 'cash-002' order by revision",
        );
        return result.rows;
      });
      expect(rows).toEqual([
        { revision: 1, fee_local_minor: "5000" },
        { revision: 2, fee_local_minor: "15000" },
      ]);
    });
  });

  it("T-015 conflicting provider ref and synthetic/customer boundary surface safely", async () => {
    await withMigratedDatabase(async (adminUrl, appUrl) => {
      const { tenantId, actorId } = await seedProgram(adminUrl);
      const approved = parseApprovedBatch(await example("approved-batch.json"));
      const first = await asTenant(appUrl, tenantId, (client) =>
        importApprovedBatch(client, tenantId, actorId, approved),
      );
      const customerDoc = parseApprovedBatch(await example("approved-batch.json"));
      customerDoc.classification = "CUSTOMER";
      customerDoc.batch_ref = "customer-boundary";
      await expect(
        asTenant(appUrl, tenantId, (client) =>
          importApprovedBatch(client, tenantId, actorId, customerDoc),
        ),
      ).rejects.toThrow(/classification|program/i);

      const provider = parseProviderCashouts(await example("provider-cashouts.json"));
      provider.rows[0].provider_ref = "wrong-ref";
      const result = await asTenant(appUrl, tenantId, (client) =>
        importProviderCashouts(client, tenantId, actorId, first.batchId, provider),
      );
      expect(result.conflictCount).toBeGreaterThanOrEqual(1);
    });
  });
});
