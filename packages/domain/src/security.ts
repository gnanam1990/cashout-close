import { createHash, timingSafeEqual } from "node:crypto";

export function sha256Text(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function constantTimeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function assertSameOriginWrite(input: {
  origin?: string | null;
  host?: string | null;
  configuredOrigin?: string | null;
}) {
  if (!input.origin) return;
  let originUrl: URL;
  try {
    originUrl = new URL(input.origin);
  } catch {
    throw new Error("Forbidden origin");
  }
  const hostMatches = input.host ? originUrl.host === input.host : false;
  let configuredMatches = false;
  if (input.configuredOrigin) {
    try {
      configuredMatches = originUrl.origin === new URL(input.configuredOrigin).origin;
    } catch {
      configuredMatches = false;
    }
  }
  if (!hostMatches && !configuredMatches) {
    throw new Error("Forbidden origin");
  }
}
