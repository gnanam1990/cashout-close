import { randomBytes } from "node:crypto";
import { Client } from "pg";
import { applyMigrations, migrationDatabaseUrl } from "../../scripts/db-migrate-lib";

export function adminDatabaseUrl() {
  return process.env.DATABASE_URL_TEST ?? migrationDatabaseUrl();
}

export function appDatabaseUrlFor(adminUrl: string) {
  const url = new URL(adminUrl);
  url.username = "cashout_app";
  url.password = "cashout_app_dev_only";
  return url.toString();
}

export async function withDisposableDatabase<T>(fn: (url: string) => Promise<T>) {
  const adminUrl = adminDatabaseUrl();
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

export async function withMigratedDatabase<T>(
  fn: (adminUrl: string, appUrl: string) => Promise<T>,
) {
  return withDisposableDatabase(async (url) => {
    await applyMigrations(url);
    return fn(url, appDatabaseUrlFor(url));
  });
}

export async function queryAsApp<T = unknown>(
  appUrl: string,
  tenantId: string | null,
  sql: string,
  params: unknown[] = [],
) {
  const client = new Client({ connectionString: appUrl });
  await client.connect();
  try {
    await client.query("begin");
    if (tenantId) {
      await client.query("select set_config('app.tenant_id', $1, true)", [tenantId]);
    }
    const result = await client.query<T>(sql, params);
    await client.query("commit");
    return result.rows as T[];
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
}
