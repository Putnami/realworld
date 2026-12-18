// JWT (HS256) tokens for the API and the browser session cookie.
import { secret } from "@encore.dev/sdk/config";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The key that signs user tokens (HS256). Any long random string; set it with
 * `encore secret set conduit.JWTSecret`. Rotating it signs every user out.
 */
const jwtSecret = secret("JWTSecret");

const DEV_KEY = "conduit-local-development-key";
const TTL_SECONDS = 60 * 60 * 24 * 30;

function key(): string {
  return jwtSecret() || DEV_KEY;
}

function sign(data: string): string {
  return createHmac("sha256", key()).update(data).digest("base64url");
}

export function signToken(userId: number): string {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ sub: String(userId), iat: now, exp: now + TTL_SECONDS })).toString(
    "base64url",
  );
  return `${header}.${payload}.${sign(`${header}.${payload}`)}`;
}

/** Returns the user id a valid token carries, or null. */
export function verifyToken(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts as [string, string, string];
  const expected = Buffer.from(sign(`${header}.${payload}`));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString()) as { sub?: string; exp?: number };
    if (typeof claims.exp !== "number" || claims.exp < Date.now() / 1000) return null;
    const id = Number(claims.sub);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}
