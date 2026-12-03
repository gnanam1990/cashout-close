import { randomBytes, createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { Pool } from "pg";
import { constantTimeEqual, assertSameOriginWrite, sha256Text } from "@cashout-close/domain";
import {
  findSessionByToken,
  membershipsForUser,
  revokeSession,
  tenantScopeForUser,
  type Role,
  type TenantScope,
} from "@cashout-close/db";

declare global {
  var cashoutDbPool: Pool | undefined;
}

export function getDbPool() {
  if (!globalThis.cashoutDbPool) {
    globalThis.cashoutDbPool = new Pool({
      connectionString:
        process.env.DATABASE_URL ??
        "postgresql://cashout_app:cashout_app_dev_only@localhost:56432/cashout_close",
      max: 8,
      idleTimeoutMillis: 10_000,
    });
  }
  return globalThis.cashoutDbPool;
}

export function requestId() {
  return randomBytes(8).toString("hex");
}

export function apiError(
  status: number,
  code: string,
  message: string,
  issues: Array<{ path: string; code: string }> = [],
) {
  return NextResponse.json({ code, message, request_id: requestId(), issues }, { status });
}

export interface Actor {
  userId: string;
  email: string;
  displayName: string;
  sessionId: string;
  csrfTokenHash: string;
  memberships: TenantScope[];
}

export async function requireActor(request: NextRequest): Promise<Actor | NextResponse> {
  const token = request.cookies.get("cashout_session")?.value;
  if (!token) return apiError(401, "UNAUTHENTICATED", "Sign in required.");
  const db = getDbPool();
  const session = await findSessionByToken(db, token);
  if (!session) return apiError(401, "UNAUTHENTICATED", "Sign in required.");
  const userResult = await db.query<{
    email: string;
    display_name: string;
    disabled_at: Date | null;
  }>("select email, display_name, disabled_at from users where id = $1", [session.userId]);
  const user = userResult.rows[0];
  if (!user || user.disabled_at) return apiError(401, "UNAUTHENTICATED", "Sign in required.");
  const memberships = await membershipsForUser(db, session.userId);
  return {
    userId: session.userId,
    email: user.email,
    displayName: user.display_name,
    sessionId: session.id,
    csrfTokenHash: session.csrfTokenHash,
    memberships,
  };
}

export function isActor(value: Actor | NextResponse): value is Actor {
  return !(value instanceof NextResponse);
}

export async function requireWriteActor(request: NextRequest): Promise<Actor | NextResponse> {
  try {
    assertSameOriginWrite({
      origin: request.headers.get("origin"),
      host: request.headers.get("host"),
      configuredOrigin: process.env.APP_ORIGIN ?? null,
    });
  } catch {
    return apiError(403, "FORBIDDEN_ORIGIN", "Forbidden origin.");
  }

  const actor = await requireActor(request);
  if (!isActor(actor)) return actor;
  const header = request.headers.get("x-csrf-token");
  const cookie = request.cookies.get("cashout_csrf")?.value;
  if (!header || !cookie || header !== cookie) {
    return apiError(403, "CSRF_REQUIRED", "CSRF token is missing or invalid.");
  }
  const headerHash = createHash("sha256").update(header).digest("hex");
  if (!constantTimeEqual(headerHash, actor.csrfTokenHash)) {
    return apiError(403, "CSRF_REQUIRED", "CSRF token is missing or invalid.");
  }
  return actor;
}

export async function requireOrgRole(
  request: NextRequest,
  orgSlug: string,
  write: boolean,
  allowed?: Role[],
): Promise<{ actor: Actor; org: TenantScope } | NextResponse> {
  const actor = write ? await requireWriteActor(request) : await requireActor(request);
  if (!isActor(actor)) return actor;
  const org = await tenantScopeForUser(getDbPool(), actor.userId, orgSlug);
  if (!org) return apiError(404, "NOT_FOUND", "Resource not found.");
  if (allowed && !allowed.includes(org.role)) {
    return apiError(403, "FORBIDDEN_ROLE", "You do not have access to this action.");
  }
  return { actor, org };
}

export function isOrgContext(
  value: { actor: Actor; org: TenantScope } | NextResponse,
): value is { actor: Actor; org: TenantScope } {
  return !(value instanceof NextResponse);
}

export function sessionCookieOptions(maxAgeSeconds: number) {
  return {
    path: "/",
    maxAge: maxAgeSeconds,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
  };
}

export async function clearSession(request: NextRequest) {
  const token = request.cookies.get("cashout_session")?.value;
  if (token) await revokeSession(getDbPool(), token);
}

export function hashForDiagnostics(value: string) {
  return sha256Text(value).slice(0, 12);
}
