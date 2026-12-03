import { type NextRequest, NextResponse } from "next/server";
import { closeBatch, withTenant } from "@cashout-close/db";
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
  ctx: RouteContext<"/api/v1/orgs/[orgId]/batches/[batchId]/close">,
) {
  const { orgId, batchId } = await ctx.params;
  const context = await requireOrgRole(request, orgId, true, ["reviewer", "admin"]);
  if (!isOrgContext(context)) return context;
  try {
    requiredIdempotencyKey(request);
    const body = (await readBoundedJson(request, 8192)) as { run_id?: string };
    const result = await withTenant(getDbPool(), context.org.tenantId, (db) =>
      closeBatch(db, context.org.tenantId, context.actor.userId, batchId, String(body.run_id)),
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorFromUnknown(error);
  }
}
