import { type NextRequest, NextResponse } from "next/server";
import { createReconcileRun, enqueueJob, withTenant } from "@cashout-close/db";
import {
  errorFromUnknown,
  getDbPool,
  isOrgContext,
  readBoundedJson,
  requiredIdempotencyKey,
  requireOrgRole,
} from "@/lib/server";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/v1/orgs/[orgId]/batches/[batchId]/runs">,
) {
  const { orgId, batchId } = await ctx.params;
  const context = await requireOrgRole(request, orgId, true, ["operator", "admin"]);
  if (!isOrgContext(context)) return context;
  try {
    requiredIdempotencyKey(request);
    const body = (await readBoundedJson(request, 8192)) as { expected_revision?: number };
    const result = await withTenant(getDbPool(), context.org.tenantId, async (db) => {
      const run = await createReconcileRun(
        db,
        context.org.tenantId,
        context.actor.userId,
        batchId,
        Number(body.expected_revision),
      );
      if (!run.replay && run.status === "queued") {
        await enqueueJob(
          db,
          context.org.tenantId,
          "reconcile_batch",
          { run_id: run.runId, batch_id: batchId },
          { runKey: `run:${run.runId}` },
        );
      }
      return run;
    });
    return NextResponse.json(result, { status: result.replay ? 200 : 201 });
  } catch (error) {
    return errorFromUnknown(error);
  }
}
