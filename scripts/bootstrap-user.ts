import { Client } from "pg";
import { migrationDatabaseUrl } from "./db-migrate-lib";
import { bootstrapUser, type BootstrapInput } from "./lib/bootstrap";

async function readStdin() {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

const raw = await readStdin();
if (!raw.trim()) {
  console.error(
    "Provide JSON on stdin: email, password, displayName, optional tenantSlug, tenantName, role",
  );
  process.exit(2);
}
const input = JSON.parse(raw) as BootstrapInput;
const client = new Client({ connectionString: migrationDatabaseUrl() });
await client.connect();
try {
  const result = await bootstrapUser(client, input);
  console.log(JSON.stringify({ status: "bootstrapped", ...result }));
} finally {
  await client.end();
}
