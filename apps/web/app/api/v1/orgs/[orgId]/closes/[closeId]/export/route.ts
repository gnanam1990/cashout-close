/* eslint-disable @typescript-eslint/no-explicit-any */
import { type NextRequest, NextResponse } from "next/server";
import { withTenant } from "@cashout-close/db";
import { errorFromUnknown, getDbPool, isOrgContext, requireOrgRole } from "@/lib/server";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/v1/orgs/[orgId]/closes/[closeId]/export">,
) {
  const { orgId, closeId } = await ctx.params;
  const context = await requireOrgRole(request, orgId, false, [
    "operator",
    "reviewer",
    "admin",
    "auditor",
  ]);
  if (!isOrgContext(context)) return context;
  try {
    const close = await withTenant(
      getDbPool(),
      context.org.tenantId,
      async (db) =>
        (
          await db.query<any>(
            "select export_json,export_csv,json_digest,csv_digest,created_at,status from closes where tenant_id=$1 and id=$2",
            [context.org.tenantId, closeId],
          )
        ).rows[0],
    );
    if (!close)
      return errorFromUnknown(
        Object.assign(new Error("Resource not found."), { status: 404, code: "NOT_FOUND" }),
      );
    if (request.nextUrl.searchParams.get("format") === "csv") {
      return new NextResponse(close.export_csv, {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": `attachment; filename="cashout-close-${closeId}.csv"`,
          "x-export-sha256": close.csv_digest,
        },
      });
    }
    return NextResponse.json({
      export: close.export_json,
      digest: close.json_digest,
      csv_digest: close.csv_digest,
      status: close.status,
      created_at: close.created_at,
    });
  } catch (error) {
    return errorFromUnknown(error);
  }
}
