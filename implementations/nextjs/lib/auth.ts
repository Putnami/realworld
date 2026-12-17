import "server-only";
import { SignJWT, jwtVerify } from "jose";

export { hashPassword, verifyPassword } from "./password";

const secret = new TextEncoder().encode(process.env.JWT_SECRET ?? "conduit-development-secret");

export async function signToken(userId: number): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret);
}

/** Returns the user id carried by a valid token, or null. */
export async function verifyToken(token: string): Promise<number | null> {
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
    const id = Number(payload.sub);
    return Number.isInteger(id) ? id : null;
  } catch {
    return null;
  }
}
