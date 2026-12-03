import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function migrationDatabaseUrl() {
  return (
    process.env.DATABASE_URL_MIGRATE ??
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres_dev_only@localhost:56432/cashout_close"
  );
}

export async function applyMigrations(connectionString: string) {
  const migrationsDir = path.join(repoRoot, "packages/db/migrations");
  const files = (await readdir(migrationsDir)).filter((file) => file.endsWith(".sql")).sort();
  const client = new Client({ connectionString });
  await client.connect();
  const applied: string[] = [];
  try {
    await client.query(`
      create table if not exists schema_migrations (
        id text primary key,
        checksum text not null,
        applied_at timestamptz not null default now()
      )
    `);

    for (const file of files) {
      const sql = await readFile(path.join(migrationsDir, file), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      const existing = await client.query("select checksum from schema_migrations where id = $1", [
        file,
      ]);
      if (existing.rowCount) {
        if (existing.rows[0]?.checksum !== checksum) {
          throw new Error(`migration checksum mismatch for ${file}`);
        }
        continue;
      }
      await client.query("begin");
      try {
        await client.query(sql);
        await client.query("insert into schema_migrations (id, checksum) values ($1, $2)", [
          file,
          checksum,
        ]);
        await client.query("commit");
        applied.push(file);
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }
  } finally {
    await client.end();
  }
  return { applied, total: files.length };
}
