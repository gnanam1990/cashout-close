import { type NextRequest, NextResponse } from "next/server";
import { withTenant } from "@cashout-close/db";
import {
  errorFromUnknown,
  getDbPool,
  isOrgContext,
  readBoundedJson,
  requireOrgRole,
} from "@/lib/server";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/v1/orgs/[orgId]/rows/[rowId]/exceptions">,
) {
  const { orgId, rowId } = await ctx.params;
  const context = await requireOrgRole(request, orgId, true, ["operator", "reviewer", "admin"]);
  if (!isOrgContext(context)) return context;
  try {
    const body = (await readBoundedJson(request, 8192)) as { action?: string; note?: string };
    const action =
      body.action === "accept" ? "accepted" : body.action === "assign" ? "assigned" : null;
    if (!action)
      throw Object.assign(new Error("Unsupported exception action."), {
        status: 422,
        code: "ACTION_UNSUPPORTED",
      });
    const count = await withTenant(getDbPool(), context.org.tenantId, async (db) => {
      const result = await db.query(
        `update exceptions set state=$1,owner_user_id=case when $1='assigned' then $3 else owner_user_id end,note=left(coalesce($2,''),300),acted_by=$3,acted_at=now()
         where tenant_id=$4 and run_id=(select run_id from row_results where tenant_id=$4 and id=$5) and payout_id=(select payout_id from row_results where tenant_id=$4 and id=$5)`,
        [action, body.note ?? "", context.actor.userId, context.org.tenantId, rowId],
      );
      if ((result.rowCount ?? 0) > 0) {
        await db.query(
          "insert into audit_events (tenant_id,actor_id,action,object_type,object_id,metadata) values ($1,$2,$3,'row_result',$4,$5::jsonb)",
          [
            context.org.tenantId,
            context.actor.userId,
            `exception_${action}`,
            rowId,
            JSON.stringify({ action, note_length: body.note?.length ?? 0 }),
          ],
        );
      }
      return result.rowCount;
    });
    return NextResponse.json({ updated: count });
  } catch (error) {
    return errorFromUnknown(error);
  }
}
