import { type NextRequest, NextResponse } from "next/server";
import { parseApprovedBatch } from "@cashout-close/contracts";
import { importApprovedBatch, withTenant } from "@cashout-close/db";
import {
  errorFromUnknown,
  getDbPool,
  isOrgContext,
  readBoundedJson,
  requiredIdempotencyKey,
  requireOrgRole,
} from "@/lib/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/v1/orgs/[orgId]/batches">) {
  const { orgId } = await ctx.params;
  const context = await requireOrgRole(request, orgId, false, ["operator", "reviewer", "admin"]);
  if (!isOrgContext(context)) return context;
  try {
    const batches = await withTenant(getDbPool(), context.org.tenantId, async (db) => {
      const result = await db.query(
        `select b.id, b.batch_ref, b.status, b.revision, b.classification, b.currency, b.created_at,
                count(ap.id) filter (where ap.active) as approved_rows,
                coalesce(sum(ap.approved_local_minor) filter (where ap.active), 0)::text as approved_total_minor
         from batches b
         left join approved_payments ap on ap.tenant_id = b.tenant_id and ap.batch_id = b.id
         group by b.id
         order by b.created_at desc
         limit 100`,
      );
      return result.rows;
    });
    return NextResponse.json({ batches });
  } catch (error) {
    return errorFromUnknown(error);
  }
}

export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/v1/orgs/[orgId]/batches">,
) {
  const { orgId } = await ctx.params;
  const context = await requireOrgRole(request, orgId, true, ["operator", "admin"]);
  if (!isOrgContext(context)) return context;
  try {
    const key = requiredIdempotencyKey(request);
    const body = parseApprovedBatch(await readBoundedJson(request));
    const result = await withTenant(getDbPool(), context.org.tenantId, (db) =>
      importApprovedBatch(db, context.org.tenantId, context.actor.userId, body, {
        idempotencyKey: key,
      }),
    );
    return NextResponse.json(result, { status: result.replay ? 200 : 201 });
  } catch (error) {
    return errorFromUnknown(error);
  }
}
