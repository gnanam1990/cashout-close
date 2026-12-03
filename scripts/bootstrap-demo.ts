import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { Client } from "pg";
import { migrationDatabaseUrl } from "./db-migrate-lib";
import { bootstrapUser } from "./lib/bootstrap";

function password() {
  return `dev-${randomBytes(18).toString("base64url")}`;
}

const client = new Client({ connectionString: migrationDatabaseUrl() });
await client.connect();
try {
  const operatorPassword = password();
  const reviewerPassword = password();
  const operator = await bootstrapUser(client, {
    email: "operator@example.com",
    password: operatorPassword,
    displayName: "Demo Operator",
    tenantSlug: "demo",
    tenantName: "Demo Finance Org",
    role: "operator",
  });
  const reviewer = await bootstrapUser(client, {
    email: "reviewer@example.com",
    password: reviewerPassword,
    displayName: "Demo Reviewer",
    tenantSlug: "demo",
    tenantName: "Demo Finance Org",
    role: "reviewer",
  });

  const policyText = await readFile(
    "docs/build-pack/08-reference/examples/program-policy.json",
    "utf8",
  );
  const tenantId = operator.tenantId;
  if (!tenantId) throw new Error("demo tenant missing");
  const existingProgram = await client.query<{ id: string }>(
    "select id from programs where tenant_id = $1 and program_ref = $2",
    [tenantId, "sample-program"],
  );
  const programId =
    existingProgram.rows[0]?.id ??
    (
      await client.query<{ id: string }>(
        "insert into programs (tenant_id, program_ref, provider_id, currency) values ($1, $2, $3, $4) returning id",
        [tenantId, "sample-program", "sample-partner", "UAH"],
      )
    ).rows[0]!.id;
  await client.query(
    `insert into policies (tenant_id, program_id, version, policy, fingerprint)
     values ($1, $2, $3, $4::jsonb, $5)
     on conflict (tenant_id, program_id, version) do nothing`,
    [tenantId, programId, 1, policyText, createHash("sha256").update(policyText).digest("hex")],
  );

  await mkdir(".local", { recursive: true });
  await writeFile(
    ".local/demo-credentials.json",
    JSON.stringify(
      {
        origin: "http://localhost:3000",
        org: "demo",
        operator: { email: "operator@example.com", password: operatorPassword },
        reviewer: { email: "reviewer@example.com", password: reviewerPassword },
      },
      null,
      2,
    ),
    { mode: 0o600 },
  );
  console.log(
    JSON.stringify({
      status: "demo_ready",
      org: "demo",
      credentials_file: ".local/demo-credentials.json",
      reviewer_user: reviewer.userId,
    }),
  );
} finally {
  await client.end();
}
