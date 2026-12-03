import { Client, type Pool, type PoolClient } from "pg";
import type { Queryable } from "./types.js";

export interface JobRow {
  id: string;
  tenant_id: string;
  type: string;
  status: string;
  payload: unknown;
  attempts: number;
  max_attempts: number;
  lease_owner: string | null;
  lease_expires_at: Date | null;
  fencing_token: number;
  created_at: Date;
}

async function withClient<T>(
  input: string | Pool,
  fn: (client: Client | PoolClient) => Promise<T>,
) {
  if (typeof input === "string") {
    const client = new Client({ connectionString: input });
    await client.connect();
    try {
      return await fn(client);
    } finally {
      await client.end();
    }
  }
  const client = await input.connect();
  try {
    return await fn(client);
  } finally {
    client.release();
  }
}

export async function enqueueJob(
  db: Queryable,
  tenantId: string,
  type: string,
  payload: unknown,
  options: { maxAttempts?: number; runKey?: string } = {},
) {
  const result = await db.query<{ id: string }>(
    `insert into jobs (tenant_id, type, payload, max_attempts, run_key)
     values ($1, $2, $3::jsonb, $4, $5)
     returning id`,
    [
      tenantId,
      type,
      JSON.stringify(payload ?? {}),
      options.maxAttempts ?? 4,
      options.runKey ?? null,
    ],
  );
  return { id: result.rows[0]!.id };
}

export async function claimNextJob(input: string | Pool, workerId: string, leaseSeconds: number) {
  return withClient(input, async (client) => {
    const result = await client.query<JobRow>("select * from claim_next_job($1, $2)", [
      workerId,
      leaseSeconds,
    ]);
    return result.rows[0] ?? null;
  });
}

export async function heartbeatJob(
  db: Queryable,
  tenantId: string,
  jobId: string,
  fencingToken: number,
  leaseSeconds: number,
) {
  const result = await db.query(
    `update jobs
     set lease_expires_at = now() + make_interval(secs => $4), updated_at = now()
     where tenant_id = $1 and id = $2 and fencing_token = $3 and status = 'leased'`,
    [tenantId, jobId, fencingToken, leaseSeconds],
  );
  return result.rowCount === 1;
}

export async function completeJob(
  input: string | Pool | Queryable,
  tenantId: string,
  jobId: string,
  fencingToken: number,
  workerId: string,
) {
  const sql = `update jobs
     set status = 'succeeded', completed_at = now(), updated_at = now(), lease_expires_at = null
     where tenant_id = $1 and id = $2 and fencing_token = $3 and lease_owner = $4 and status = 'leased'`;
  const params = [tenantId, jobId, fencingToken, workerId];
  if (typeof input === "string") {
    const client = new Client({ connectionString: input });
    await client.connect();
    try {
      const result = await client.query(sql, params);
      return result.rowCount === 1;
    } finally {
      await client.end();
    }
  }
  if ("connect" in input && typeof input.connect === "function" && "totalCount" in input) {
    const client = await input.connect();
    try {
      const result = await client.query(sql, params);
      return result.rowCount === 1;
    } finally {
      client.release();
    }
  }
  const result = await input.query(sql, params);
  return result.rowCount === 1;
}

export async function failJob(
  db: Queryable,
  tenantId: string,
  jobId: string,
  fencingToken: number,
  code: string,
  message: string,
  retryable: boolean,
) {
  const result = await db.query(
    `update jobs
     set status = case when $6 and attempts < max_attempts then 'queued' else 'dead' end,
         lease_expires_at = case when $6 and attempts < max_attempts then now() + interval '5 seconds' else null end,
         last_error_code = $4,
         last_error_message = left($5, 300),
         updated_at = now()
     where tenant_id = $1 and id = $2 and fencing_token = $3 and status = 'leased'`,
    [tenantId, jobId, fencingToken, code, message, retryable],
  );
  return result.rowCount === 1;
}
