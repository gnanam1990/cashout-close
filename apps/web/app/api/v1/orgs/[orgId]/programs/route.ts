import { type NextRequest, NextResponse } from "next/server";
import { withTenant } from "@cashout-close/db";
import { getDbPool, isOrgContext, requireOrgRole } from "@/lib/server";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/v1/orgs/[orgId]/programs">,
) {
  const { orgId } = await ctx.params;
  const context = await requireOrgRole(request, orgId, false, ["operator", "reviewer", "admin"]);
  if (!isOrgContext(context)) return context;
  const rows = await withTenant(getDbPool(), context.org.tenantId, async (db) => {
    const result = await db.query(
      `select p.program_ref, p.provider_id, p.currency, max(policy.version) as latest_policy_version
       from programs p left join policies policy
         on policy.tenant_id = p.tenant_id and policy.program_id = p.id
       group by p.program_ref, p.provider_id, p.currency
       order by p.program_ref`,
    );
    return result.rows;
  });
  return NextResponse.json({ programs: rows });
}
