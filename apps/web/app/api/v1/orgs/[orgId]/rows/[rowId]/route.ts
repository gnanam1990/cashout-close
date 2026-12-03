import { type NextRequest, NextResponse } from "next/server";
import { withTenant } from "@cashout-close/db";
import { errorFromUnknown, getDbPool, isOrgContext, requireOrgRole } from "@/lib/server";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/v1/orgs/[orgId]/rows/[rowId]">,
) {
  const { orgId, rowId } = await ctx.params;
  const context = await requireOrgRole(request, orgId, false, [
    "operator",
    "reviewer",
    "admin",
    "auditor",
  ]);
  if (!isOrgContext(context)) return context;
  try {
    const payload = await withTenant(getDbPool(), context.org.tenantId, async (db) => {
      const row = (
        await db.query(
          `select rr.id,rr.run_id,rr.batch_id,rr.payout_id,rr.provider_ref,rr.approved_minor::text,
                  rr.settlement_status,rr.delivery_state,rr.benchmark_minor::text,
                  rr.approval_to_benchmark_minor::text,rr.benchmark_to_gross_minor::text,
                  rr.gross_minor::text,rr.fee_minor::text,rr.net_minor::text,rr.residual_minor::text,
                  rr.approval_gap_minor::text,rr.reasons,rr.explanation,b.batch_ref,b.currency,b.classification
           from row_results rr join batches b on b.tenant_id=rr.tenant_id and b.id=rr.batch_id
           where rr.tenant_id=$1 and rr.id=$2`,
          [context.org.tenantId, rowId],
        )
      ).rows[0];
      if (!row) return null;
      const exceptions = (
        await db.query(
          `select reason_code,state,note,acted_at,owner_user_id is not null as has_owner
           from exceptions where tenant_id=$1 and run_id=$2 and payout_id=$3 order by reason_code`,
          [context.org.tenantId, row.run_id, row.payout_id],
        )
      ).rows;
      const chain = (
        await db.query(
          `select network,verified,failure_reason,amount_atomic::text,observed_at,operation_type,adapter_mode,raw_digest
           from chain_observations where tenant_id=$1 and batch_id=$2 and payout_id=$3
           order by created_at desc limit 1`,
          [context.org.tenantId, row.batch_id, row.payout_id],
        )
      ).rows[0];
      const benchmark = (
        await db.query(
          `select asset_id,currency,target_at,base_at,quote_at,rate_text,status,failure_reason,
                  adapter_mode,credit_count,signed_offset_seconds,request_digest,response_digest
           from benchmark_observations where tenant_id=$1 and batch_id=$2 and payout_id=$3 and run_id=$4
           order by created_at desc limit 1`,
          [context.org.tenantId, row.batch_id, row.payout_id, row.run_id],
        )
      ).rows[0];
      return { row, exceptions, chain: chain ?? null, benchmark: benchmark ?? null };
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
