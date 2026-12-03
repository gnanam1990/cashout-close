import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";

const origin = process.env.APP_ORIGIN ?? "http://localhost:3000";
const org = "demo";

function cookieHeader(setCookies: string[]) {
  return setCookies.map((cookie) => cookie.split(";")[0]).join("; ");
}

async function login(email: string, password: string) {
  const response = await fetch(`${origin}/api/v1/session`, {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw new Error(`login failed ${response.status}`);
  const cookies = cookieHeader(response.headers.getSetCookie());
  const csrf = cookies.match(/cashout_csrf=([^;]+)/)?.[1];
  if (!csrf) throw new Error("missing csrf cookie");
  return { cookies, csrf };
}

async function api<T>(
  session: { cookies: string; csrf: string },
  path: string,
  init: RequestInit = {},
) {
  const response = await fetch(`${origin}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { "content-type": "application/json" } : {}),
      ...(init.method
        ? { "x-csrf-token": session.csrf, "idempotency-key": crypto.randomUUID() }
        : {}),
      cookie: session.cookies,
      origin,
      ...(init.headers ?? {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(`${path} failed ${response.status}: ${data.message ?? "unknown"}`);
  return data as T;
}

async function example(name: string) {
  return JSON.parse(await readFile(`docs/build-pack/08-reference/examples/${name}`, "utf8"));
}

const credentials = JSON.parse(await readFile(".local/demo-credentials.json", "utf8"));
const suffix = Date.now().toString(36);
const batchRef = `sample-e2e-${suffix}`;
const approved = await example("approved-batch.json");
approved.batch_ref = batchRef;
const provider = await example("provider-cashouts.json");
provider.batch_ref = batchRef;
const receipts = await example("receipt-observations.json");
receipts.batch_ref = batchRef;

const operator = await login(credentials.operator.email, credentials.operator.password);
const batch = await api<{ batchId: string; revision: number }>(
  operator,
  `/api/v1/orgs/${org}/batches`,
  { method: "POST", body: JSON.stringify(approved) },
);
const providerResult = await api<{ revision: number }>(
  operator,
  `/api/v1/orgs/${org}/batches/${batch.batchId}/evidence/provider`,
  { method: "POST", body: JSON.stringify(provider) },
);
const receiptResult = await api<{ revision: number }>(
  operator,
  `/api/v1/orgs/${org}/batches/${batch.batchId}/evidence/receipts`,
  { method: "POST", body: JSON.stringify(receipts) },
);
const run = await api<{ runId: string }>(
  operator,
  `/api/v1/orgs/${org}/batches/${batch.batchId}/runs`,
  { method: "POST", body: JSON.stringify({ expected_revision: receiptResult.revision }) },
);
execFileSync("pnpm", ["worker:once"], { cwd: process.cwd(), stdio: "pipe" });
const runPayload = await api<{
  run: { status: string };
  rows: Array<{
    id: string;
    payout_id: string;
    residual_minor: string | null;
    approval_gap_minor: string | null;
    delivery_state: string;
    reasons: string[];
  }>;
}>(operator, `/api/v1/orgs/${org}/runs/${run.runId}`);
if (runPayload.run.status !== "succeeded")
  throw new Error(`run did not succeed: ${runPayload.run.status}`);
for (const row of runPayload.rows.filter((row) => row.reasons.length > 0)) {
  await api(operator, `/api/v1/orgs/${org}/rows/${row.id}/exceptions`, {
    method: "POST",
    body: JSON.stringify({ action: "accept", note: "Accepted in synthetic demo review" }),
  });
}

await api(operator, `/api/v1/orgs/${org}/batches/${batch.batchId}/review`, {
  method: "POST",
  body: "{}",
});
const reviewer = await login(credentials.reviewer.email, credentials.reviewer.password);
const close = await api<{ closeId: string; status: string; jsonDigest: string }>(
  reviewer,
  `/api/v1/orgs/${org}/batches/${batch.batchId}/close`,
  { method: "POST", body: JSON.stringify({ run_id: run.runId }) },
);
const exported = await api<{ digest: string; export: { rows: unknown[] } }>(
  reviewer,
  `/api/v1/orgs/${org}/closes/${close.closeId}/export`,
);
const summary = {
  batch_ref: batchRef,
  batch_id: batch.batchId,
  provider_revision: providerResult.revision,
  receipt_revision: receiptResult.revision,
  run_status: runPayload.run.status,
  row_states: runPayload.rows.map((row) => ({
    payout_id: row.payout_id,
    delivery_state: row.delivery_state,
    residual_minor: row.residual_minor,
    approval_gap_minor: row.approval_gap_minor,
  })),
  close_status: close.status,
  export_rows: exported.export.rows.length,
  digest_prefix: exported.digest.slice(0, 16),
};
await writeFile(".local/demo-e2e.json", JSON.stringify(summary, null, 2), { mode: 0o600 });
console.log(JSON.stringify(summary, null, 2));
