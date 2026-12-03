import { randomBytes } from "node:crypto";
import argon2 from "argon2";
import { sha256Text } from "./crypto.js";
import type { Queryable } from "./types.js";

export async function hashPassword(password: string) {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

export async function verifyPassword(hash: string, password: string) {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

function opaqueToken() {
  return randomBytes(32).toString("base64url");
}

export async function createSession(db: Queryable, userId: string, ttlSeconds: number) {
  const token = opaqueToken();
  const csrfToken = opaqueToken();
  const result = await db.query<{ id: string; expires_at: Date }>(
    `insert into sessions (user_id, token_hash, csrf_token_hash, expires_at)
     values ($1, $2, $3, now() + make_interval(secs => $4))
     returning id, expires_at`,
    [userId, sha256Text(token), sha256Text(csrfToken), ttlSeconds],
  );
  return {
    id: result.rows[0]!.id,
    token,
    csrfToken,
    expiresAt: result.rows[0]!.expires_at,
  };
}

export async function findSessionByToken(db: Queryable, token: string) {
  const result = await db.query<{
    id: string;
    user_id: string;
    csrf_token_hash: string;
    expires_at: Date;
  }>(
    `select id, user_id, csrf_token_hash, expires_at
     from sessions
     where token_hash = $1 and revoked_at is null and expires_at > now()`,
    [sha256Text(token)],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    csrfTokenHash: row.csrf_token_hash,
    expiresAt: row.expires_at,
  };
}

export async function revokeSession(db: Queryable, token: string) {
  await db.query(
    "update sessions set revoked_at = now() where token_hash = $1 and revoked_at is null",
    [sha256Text(token)],
  );
}

export async function revokeSessionsForUser(db: Queryable, userId: string) {
  await db.query(
    "update sessions set revoked_at = now() where user_id = $1 and revoked_at is null",
    [userId],
  );
}
