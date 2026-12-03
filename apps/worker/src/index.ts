import { Client } from "pg";
import { claimNextJob, completeJob, failJob, processReconcileRun } from "@cashout-close/db";

const databaseUrl =
  process.env.DATABASE_URL ??
  "postgresql://cashout_app:cashout_app_dev_only@localhost:56432/cashout_close";
const workerId = process.env.WORKER_ID ?? `worker-${process.pid}`;

async function processOne() {
  const job = await claimNextJob(databaseUrl, workerId, 60);
  if (!job) return false;
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query("begin");
    await client.query("select set_config('app.tenant_id', $1, true)", [job.tenant_id]);
    if (job.type !== "reconcile_batch") throw new Error(`unsupported job type ${job.type}`);
    const payload = job.payload as { run_id?: string };
    if (!payload.run_id) throw new Error("run_id is required");
    await processReconcileRun(client, job.tenant_id, payload.run_id);
    const completed = await completeJob(client, job.tenant_id, job.id, job.fencing_token, workerId);
    if (!completed) throw new Error("job fencing check failed");
    await client.query("commit");
    console.log(
      JSON.stringify({ level: "info", msg: "job succeeded", job_id: job.id, type: job.type }),
    );
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    const failureClient = new Client({ connectionString: databaseUrl });
    await failureClient.connect().catch(() => undefined);
    await failureClient
      .query("select set_config('app.tenant_id', $1, false)", [job.tenant_id])
      .catch(() => undefined);
    await failJob(
      failureClient,
      job.tenant_id,
      job.id,
      job.fencing_token,
      "JOB_FAILED",
      error instanceof Error ? error.message : "job failed",
      true,
    ).catch(() => false);
    await failureClient.end().catch(() => undefined);
    console.error(
      JSON.stringify({
        level: "error",
        msg: "job failed",
        job_id: job.id,
        type: job.type,
        error: error instanceof Error ? error.message : "job failed",
      }),
    );
  } finally {
    await client.end();
  }
  return true;
}

if (process.argv.includes("--once")) {
  const worked = await processOne();
  process.exit(worked ? 0 : 2);
}

console.log(JSON.stringify({ level: "info", msg: "cashout worker started", worker_id: workerId }));
for (;;) {
  const worked = await processOne().catch(() => false);
  if (!worked) await new Promise((resolve) => setTimeout(resolve, 2000));
}
