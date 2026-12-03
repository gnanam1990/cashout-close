import { type NextRequest, NextResponse } from "next/server";
import { withTenant } from "@cashout-close/db";
import { errorFromUnknown, getDbPool, isOrgContext, requireOrgRole } from "@/lib/server";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/v1/orgs/[orgId]/runs/[runId]">,
) {
  const { orgId, runId } = await ctx.params;
  const context = await requireOrgRole(request, orgId, false, [
    "operator",
    "reviewer",
    "admin",
    "auditor",
  ]);
  if (!isOrgContext(context)) return context;
  try {
    const payload = await withTenant(getDbPool(), context.org.tenantId, async (db) => {
      const run = (
        await db.query(
          "select id,batch_id,status,batch_revision,input_digest,output_digest,error_code,created_at,completed_at from runs where tenant_id=$1 and id=$2",
          [context.org.tenantId, runId],
        )
      ).rows[0];
      if (!run) return null;
      const rows = (
        await db.query(
          "select id,payout_id,provider_ref,approved_minor::text,settlement_status,delivery_state,benchmark_minor::text,gross_minor::text,fee_minor::text,net_minor::text,residual_minor::text,approval_gap_minor::text,reasons,explanation from row_results where tenant_id=$1 and run_id=$2 order by payout_id",
          [context.org.tenantId, runId],
        )
      ).rows;
      return { run, rows };
    });
    if (!payload)
      return errorFromUnknown(
        Object.assign(new Error("Resource not found."), { status: 404, code: "NOT_FOUND" }),
      );
    return NextResponse.json(payload);
  } catch (error) {
    return errorFromUnknown(error);
  }
}
