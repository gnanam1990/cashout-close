import { type NextRequest, NextResponse } from "next/server";
import { parseProviderCashouts, parseReceiptObservations } from "@cashout-close/contracts";
import { importProviderCashouts, importReceiptObservations, withTenant } from "@cashout-close/db";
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
  ctx: RouteContext<"/api/v1/orgs/[orgId]/batches/[batchId]/evidence/[kind]">,
) {
  const { orgId, batchId, kind } = await ctx.params;
  const context = await requireOrgRole(request, orgId, true, ["operator", "admin"]);
  if (!isOrgContext(context)) return context;
  try {
    const key = requiredIdempotencyKey(request);
    const body = await readBoundedJson(request);
    const result = await withTenant(getDbPool(), context.org.tenantId, (db) => {
      if (kind === "provider") {
        return importProviderCashouts(
          db,
          context.org.tenantId,
          context.actor.userId,
          batchId,
          parseProviderCashouts(body),
          {
            idempotencyKey: key,
          },
        );
      }
      if (kind === "receipts") {
        return importReceiptObservations(
          db,
          context.org.tenantId,
          context.actor.userId,
          batchId,
          parseReceiptObservations(body),
          {
            idempotencyKey: key,
          },
        );
      }
      throw Object.assign(new Error("Evidence kind is unsupported."), {
        status: 422,
        code: "EVIDENCE_KIND_UNSUPPORTED",
      });
    });
    return NextResponse.json(result, { status: result.replay ? 200 : 201 });
  } catch (error) {
    return errorFromUnknown(error);
  }
}
