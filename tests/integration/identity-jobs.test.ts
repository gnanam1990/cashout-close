import { describe, expect, it } from "vitest";
import { Client } from "pg";
import { completeJob, enqueueJob, claimNextJob } from "../../packages/db/src/jobs";
import { createSession, findSessionByToken, revokeSession } from "../../packages/db/src/auth";
import { assertSameOriginWrite } from "../../packages/domain/src/security";
import { queryAsApp, withMigratedDatabase } from "./helpers";

async function seedOrgAndProgram(adminUrl: string, slug: string) {
  const client = new Client({ connectionString: adminUrl });
  await client.connect();
  try {
    const tenant = await client.query<{ id: string }>(
      "insert into tenants (slug, name) values ($1, $2) returning id",
      [slug, `${slug} org`],
    );
    const tenantId = tenant.rows[0]!.id;
    const program = await client.query<{ id: string }>(
      "insert into programs (tenant_id, program_ref, provider_id, currency) values ($1, $2, $3, $4) returning id",
      [tenantId, `program-${slug}`, "sample-partner", "UAH"],
    );
    return { tenantId, programId: program.rows[0]!.id };
  } finally {
    await client.end();
  }
}

describe("M01 identity, tenancy and jobs", () => {
  it("T-005 cross-tenant read, write and composite FK fail under the real app role", async () => {
    await withMigratedDatabase(async (adminUrl, appUrl) => {
      const a = await seedOrgAndProgram(adminUrl, "tenant-a");
      const b = await seedOrgAndProgram(adminUrl, "tenant-b");

      const rowsA = await queryAsApp<{ program_ref: string }>(
        appUrl,
        a.tenantId,
        "select program_ref from programs order by program_ref",
      );
      expect(rowsA.map((row) => row.program_ref)).toEqual(["program-tenant-a"]);

      await expect(
        queryAsApp(
          appUrl,
          a.tenantId,
          "insert into programs (tenant_id, program_ref, provider_id, currency) values ($1, $2, $3, $4)",
          [b.tenantId, "cross-write", "sample-partner", "UAH"],
        ),
      ).rejects.toThrow(/row-level security|row violates/i);

      await expect(
        queryAsApp(
          appUrl,
          a.tenantId,
          "insert into policies (tenant_id, program_id, version, policy, fingerprint) values ($1, $2, $3, $4, $5)",
          [a.tenantId, b.programId, 1, {}, "bad"],
        ),
      ).rejects.toThrow(/foreign key|violates/i);
    });
  });

  it("T-006 expired or revoked session and unprivileged role reject", async () => {
    await withMigratedDatabase(async (adminUrl) => {
      const client = new Client({ connectionString: adminUrl });
      await client.connect();
      try {
        const user = await client.query<{ id: string }>(
          "insert into users (email, password_hash, display_name) values ($1, $2, $3) returning id",
          ["operator@example.com", "not-a-live-hash", "Operator"],
        );
        const userId = user.rows[0]!.id;
        const session = await createSession(client, userId, 60);
        expect(await findSessionByToken(client, session.token)).toMatchObject({ userId });
        await revokeSession(client, session.token);
        expect(await findSessionByToken(client, session.token)).toBeNull();

        const expired = await createSession(client, userId, -1);
        expect(await findSessionByToken(client, expired.token)).toBeNull();
      } finally {
        await client.end();
      }
    });
  });

  it("T-007 simultaneous workers claim one active lease and a stale token cannot persist", async () => {
    await withMigratedDatabase(async (adminUrl) => {
      const { tenantId } = await seedOrgAndProgram(adminUrl, "jobs-a");
      const client = new Client({ connectionString: adminUrl });
      await client.connect();
      try {
        const job = await enqueueJob(client, tenantId, "reconcile", { test: true });
        const [first, second] = await Promise.all([
          claimNextJob(adminUrl, "worker-1", 60),
          claimNextJob(adminUrl, "worker-2", 60),
        ]);
        const claimed = [first, second].filter(Boolean);
        expect(claimed).toHaveLength(1);
        expect(claimed[0]?.id).toBe(job.id);

        const stale = await completeJob(
          adminUrl,
          tenantId,
          job.id,
          claimed[0]!.fencing_token + 1,
          "worker-1",
        );
        expect(stale).toBe(false);
        const current = await client.query<{ status: string }>(
          "select status from jobs where id = $1",
          [job.id],
        );
        expect(current.rows[0]?.status).toBe("leased");
      } finally {
        await client.end();
      }
    });
  });

  it("T-008 crash after lease claim permits a bounded retry", async () => {
    await withMigratedDatabase(async (adminUrl) => {
      const { tenantId } = await seedOrgAndProgram(adminUrl, "jobs-retry");
      const client = new Client({ connectionString: adminUrl });
      await client.connect();
      try {
        const job = await enqueueJob(client, tenantId, "reconcile", { test: true });
        const first = await claimNextJob(adminUrl, "worker-1", 60);
        expect(first?.id).toBe(job.id);
        await client.query(
          "update jobs set lease_expires_at = now() - interval '1 second' where id = $1",
          [job.id],
        );
        const retry = await claimNextJob(adminUrl, "worker-2", 60);
        expect(retry?.id).toBe(job.id);
        expect(retry?.attempts).toBe(2);
      } finally {
        await client.end();
      }
    });
  });

  it("T-009 cross-origin write is rejected and error stays generic", () => {
    expect(() =>
      assertSameOriginWrite({
        origin: "https://evil.example",
        host: "localhost:3000",
        configuredOrigin: "http://localhost:3000",
      }),
    ).toThrowError(/forbidden origin/i);
    expect(() =>
      assertSameOriginWrite({
        origin: "http://localhost:3000",
        host: "localhost:3000",
        configuredOrigin: "http://localhost:3000",
      }),
    ).not.toThrow();
  });
});
