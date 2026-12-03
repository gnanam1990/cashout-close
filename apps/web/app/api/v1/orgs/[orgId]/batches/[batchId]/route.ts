import { type NextRequest, NextResponse } from "next/server";
import { withTenant } from "@cashout-close/db";
import { errorFromUnknown, getDbPool, isOrgContext, requireOrgRole } from "@/lib/server";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/v1/orgs/[orgId]/batches/[batchId]">,
) {
  const { orgId, batchId } = await ctx.params;
  const context = await requireOrgRole(request, orgId, false, ["operator", "reviewer", "admin"]);
  if (!isOrgContext(context)) return context;
  try {
    const payload = await withTenant(getDbPool(), context.org.tenantId, async (db) => {
      const batchResult = await db.query(
        `select b.id, b.batch_ref, b.status, b.revision, b.classification, b.currency, b.provider_id,
                b.approved_at, b.created_at, b.current_run_id, p.program_ref
         from batches b join programs p on p.tenant_id=b.tenant_id and p.id=b.program_id
         where b.tenant_id = $1 and b.id = $2`,
        [context.org.tenantId, batchId],
      );
      const batch = batchResult.rows[0];
      if (!batch) return null;
      const rows = await db.query(
        `select payout_id, expected_provider_ref, approved_local_minor::text, network, operation_id
         from approved_payments
         where tenant_id = $1 and batch_id = $2 and active = true
         order by payout_id`,
        [context.org.tenantId, batchId],
      );
      const evidence = await db.query(
        `select kind, count(*)::int as imports, sum(row_count)::int as rows, sum(conflict_count)::int as conflicts
         from evidence_imports where tenant_id = $1 and batch_id = $2 group by kind`,
        [context.org.tenantId, batchId],
      );
      const close = await db.query(
        `select id,status,json_digest,csv_digest,created_at from closes
         where tenant_id=$1 and batch_id=$2 order by created_at desc limit 1`,
        [context.org.tenantId, batchId],
      );
      return { batch, rows: rows.rows, evidence: evidence.rows, close: close.rows[0] ?? null };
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
