import type { Client } from "pg";
import { hashPassword } from "../../packages/db/src/auth";

export interface BootstrapInput {
  email: string;
  password: string;
  displayName: string;
  tenantSlug?: string;
  tenantName?: string;
  role?: "operator" | "reviewer" | "admin" | "auditor";
}

export async function bootstrapUser(client: Client, input: BootstrapInput) {
  if (!input.email.includes("@")) throw new Error("email is invalid");
  if (input.password.length < 12) throw new Error("password must be at least 12 characters");
  const passwordHash = await hashPassword(input.password);
  const existing = await client.query<{ id: string }>(
    "select id from users where lower(email) = lower($1)",
    [input.email],
  );
  let userId: string;
  if (existing.rows[0]) {
    userId = existing.rows[0].id;
    await client.query(
      "update users set password_hash = $1, display_name = $2, disabled_at = null where id = $3",
      [passwordHash, input.displayName, userId],
    );
  } else {
    const inserted = await client.query<{ id: string }>(
      "insert into users (email, password_hash, display_name) values ($1, $2, $3) returning id",
      [input.email, passwordHash, input.displayName],
    );
    userId = inserted.rows[0]!.id;
  }

  let tenantId: string | null = null;
  if (input.tenantSlug) {
    const tenant = await client.query<{ id: string }>(
      `insert into tenants (slug, name) values ($1, $2)
       on conflict (slug) do update set name = excluded.name
       returning id`,
      [input.tenantSlug, input.tenantName ?? input.tenantSlug],
    );
    tenantId = tenant.rows[0]!.id;
    await client.query(
      `insert into memberships (tenant_id, user_id, role) values ($1, $2, $3)
       on conflict (tenant_id, user_id) do update set role = excluded.role`,
      [tenantId, userId, input.role ?? "operator"],
    );
  }

  return { userId, tenantId, email: input.email, role: input.role ?? null };
}
