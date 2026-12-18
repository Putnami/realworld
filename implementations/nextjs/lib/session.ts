import "server-only";
import { cookies } from "next/headers";
import { verifyToken } from "./auth";
import { prisma } from "./db";

export const SESSION_COOKIE = "conduit_session";
const COOKIE = SESSION_COOKIE;

export type SessionUser = {
  id: number;
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
};

/** The signed-in user, read from the httpOnly session cookie. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const id = await verifyToken(token);
  if (id === null) return null;
  return prisma.user.findUnique({
    where: { id },
    select: { id: true, username: true, email: true, bio: true, image: true },
  });
}

export async function setSession(token: string) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSession() {
  (await cookies()).delete(COOKIE);
}
