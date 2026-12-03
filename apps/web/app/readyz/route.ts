import { NextResponse } from "next/server";
import { getDbPool } from "../../lib/server";

export const runtime = "nodejs";

export async function GET() {
  try {
    await getDbPool().query("select 1");
    return NextResponse.json({ status: "ready" });
  } catch {
    return NextResponse.json({ status: "not_ready" }, { status: 503 });
  }
}
