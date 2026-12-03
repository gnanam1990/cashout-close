import type { Client, PoolClient } from "pg";

export type Queryable = Pick<Client | PoolClient, "query">;

export type Role = "operator" | "reviewer" | "admin" | "auditor";

export interface TenantScope {
  tenantId: string;
  slug: string;
  name: string;
  role: Role;
}
