import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { verifyToken } from "./auth";
import { findUserById, type UserRecord } from "./users";
import { SESSION_COOKIE } from "./session-cookie";

/** The signed-in user of the current request (from the httpOnly session cookie), or null. */
export const getViewer = cache(async (): Promise<UserRecord | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const id = await verifyToken(token);
  return id ? findUserById(id) : null;
});

export async function startSession(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.COOKIE_SECURE === "true",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
