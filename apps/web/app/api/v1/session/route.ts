import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSession, membershipsForUser, verifyPassword } from "@cashout-close/db";
import { assertSameOriginWrite } from "@cashout-close/domain";
import {
  apiError,
  clearSession,
  getDbPool,
  requireActor,
  requireWriteActor,
  isActor,
  sessionCookieOptions,
} from "../../../../lib/server";

export const runtime = "nodejs";

const loginSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(1024),
});

const windowMs = 5 * 60 * 1000;
const maxAttempts = 8;
const loginAttempts = new Map<string, number[]>();

function rateLimitKey(request: NextRequest, email: string) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  return `${ip}:${email.toLowerCase()}`;
}

function tooManyAttempts(key: string) {
  const now = Date.now();
  const recent = (loginAttempts.get(key) ?? []).filter((time) => now - time < windowMs);
  loginAttempts.set(key, recent);
  return recent.length >= maxAttempts;
}

function recordAttempt(key: string) {
  const now = Date.now();
  const recent = (loginAttempts.get(key) ?? []).filter((time) => now - time < windowMs);
  recent.push(now);
  loginAttempts.set(key, recent);
}

export async function POST(request: NextRequest) {
  try {
    assertSameOriginWrite({
      origin: request.headers.get("origin"),
      host: request.headers.get("host"),
      configuredOrigin: process.env.APP_ORIGIN ?? null,
    });
  } catch {
    return apiError(403, "FORBIDDEN_ORIGIN", "Forbidden origin.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(422, "INVALID_JSON", "Request body is invalid.");
  }
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      422,
      "SCHEMA_INVALID",
      "Request body is invalid.",
      parsed.error.issues.map((issue) => ({ path: issue.path.join("."), code: issue.code })),
    );
  }

  const key = rateLimitKey(request, parsed.data.email);
  if (tooManyAttempts(key)) {
    return apiError(429, "RATE_LIMITED", "Too many sign-in attempts. Try again later.");
  }

  const db = getDbPool();
  const userResult = await db.query<{
    id: string;
    email: string;
    display_name: string;
    password_hash: string;
    disabled_at: Date | null;
  }>(
    "select id, email, display_name, password_hash, disabled_at from users where lower(email) = lower($1)",
    [parsed.data.email],
  );
  const user = userResult.rows[0];
  const passwordOk = user ? await verifyPassword(user.password_hash, parsed.data.password) : false;
  if (!user || user.disabled_at || !passwordOk) {
    recordAttempt(key);
    return apiError(401, "SIGN_IN_FAILED", "Check your sign-in details.");
  }

  const ttlSeconds = Number(process.env.SESSION_TTL_SECONDS ?? 8 * 60 * 60);
  const session = await createSession(db, user.id, ttlSeconds);
  const memberships = await membershipsForUser(db, user.id);
  const response = NextResponse.json(
    {
      user: { id: user.id, email: user.email, display_name: user.display_name },
      memberships: memberships.map((membership) => ({
        tenant_id: membership.tenantId,
        slug: membership.slug,
        name: membership.name,
        role: membership.role,
      })),
    },
    { status: 201 },
  );
  response.cookies.set("cashout_session", session.token, {
    ...sessionCookieOptions(ttlSeconds),
    httpOnly: true,
  });
  response.cookies.set("cashout_csrf", session.csrfToken, {
    ...sessionCookieOptions(ttlSeconds),
    httpOnly: false,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const actor = await requireActor(request);
  if (!isActor(actor)) return actor;
  return NextResponse.json({
    user: { id: actor.userId, email: actor.email, display_name: actor.displayName },
    memberships: actor.memberships.map((membership) => ({
      tenant_id: membership.tenantId,
      slug: membership.slug,
      name: membership.name,
      role: membership.role,
    })),
  });
}

export async function DELETE(request: NextRequest) {
  const actor = await requireWriteActor(request);
  if (!isActor(actor)) return actor;
  if (!request.headers.get("idempotency-key")) {
    return apiError(422, "IDEMPOTENCY_KEY_REQUIRED", "Idempotency-Key header is required.");
  }
  await clearSession(request);
  const response = NextResponse.json({ revoked: true });
  response.cookies.set("cashout_session", "", { path: "/", maxAge: 0 });
  response.cookies.set("cashout_csrf", "", { path: "/", maxAge: 0 });
  return response;
}
