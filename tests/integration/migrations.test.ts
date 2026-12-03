import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { Client } from "pg";
import { applyMigrations, migrationDatabaseUrl } from "../../scripts/db-migrate-lib";

async function withDisposableDatabase<T>(fn: (url: string) => Promise<T>) {
  const adminUrl = migrationDatabaseUrl();
  const admin = new Client({ connectionString: adminUrl });
  const suffix = randomBytes(6).toString("hex");
  const dbName = `cashout_test_${suffix}`;
  await admin.connect();
  try {
    await admin.query(`create database "${dbName}"`);
    const url = new URL(adminUrl);
    url.pathname = `/${dbName}`;
    return await fn(url.toString());
  } finally {
    try {
      await admin.query(`drop database if exists "${dbName}" with (force)`);
    } finally {
      await admin.end();
    }
  }
}

describe("T-002 migrations", () => {
  it("applies to an empty database and is idempotently tracked on rerun", async () => {
    await withDisposableDatabase(async (url) => {
      const first = await applyMigrations(url);
      const second = await applyMigrations(url);
      expect(first.applied.length).toBeGreaterThanOrEqual(1);
      expect(second.applied).toEqual([]);

      const client = new Client({ connectionString: url });
      await client.connect();
      try {
        const result = await client.query("select count(*)::int as count from schema_migrations");
        expect(result.rows[0]?.count).toBeGreaterThanOrEqual(1);
      } finally {
        await client.end();
      }
    });
  });
});
