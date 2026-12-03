import { type NextRequest, NextResponse } from "next/server";
import { createCorrection, withTenant } from "@cashout-close/db";
import {
  errorFromUnknown,
  getDbPool,
  isOrgContext,
  requiredIdempotencyKey,
  requireOrgRole,
} from "@/lib/server";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/v1/orgs/[orgId]/batches/[batchId]/corrections">,
) {
  const { orgId, batchId } = await ctx.params;
  const context = await requireOrgRole(request, orgId, true, ["operator", "admin"]);
  if (!isOrgContext(context)) return context;
  try {
    requiredIdempotencyKey(request);
    const result = await withTenant(getDbPool(), context.org.tenantId, (db) =>
      createCorrection(db, context.org.tenantId, context.actor.userId, batchId),
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorFromUnknown(error);
  }
}
