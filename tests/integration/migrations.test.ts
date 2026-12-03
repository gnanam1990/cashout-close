import { describe, expect, it } from "vitest";
import { Client } from "pg";
import { applyMigrations } from "../../scripts/db-migrate-lib";
import { withDisposableDatabase } from "./helpers";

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
