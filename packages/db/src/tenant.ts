import type { Pool, PoolClient } from "pg";
import type { Queryable, Role, TenantScope } from "./types.js";

export async function withTenant<T>(
  pool: Pool,
  tenantId: string,
  fn: (client: PoolClient) => Promise<T>,
) {
  const client = await pool.connect();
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
    client.release();
  }
}

export async function tenantScopeForUser(
  db: Queryable,
  userId: string,
  slug: string,
): Promise<TenantScope | null> {
  const result = await db.query<{ tenant_id: string; slug: string; name: string; role: Role }>(
    "select tenant_id, slug, name, role from tenant_scope_for_user($1, $2)",
    [userId, slug],
  );
  const row = result.rows[0];
  if (!row) return null;
  return { tenantId: row.tenant_id, slug: row.slug, name: row.name, role: row.role };
}

export async function membershipsForUser(db: Queryable, userId: string): Promise<TenantScope[]> {
  const result = await db.query<{ tenant_id: string; slug: string; name: string; role: Role }>(
    "select tenant_id, slug, name, role from memberships_for_user($1)",
    [userId],
  );
  return result.rows.map((row: { tenant_id: string; slug: string; name: string; role: Role }) => ({
    tenantId: row.tenant_id,
    slug: row.slug,
    name: row.name,
    role: row.role,
  }));
}
