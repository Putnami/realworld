import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

// Kept in sync with lib/session.ts; Proxy should not import server-only modules.
const SESSION_COOKIE = "conduit_session";
const secret = new TextEncoder().encode(process.env.JWT_SECRET || "conduit-dev-secret");

async function signedIn(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  try {
    await jwtVerify(token, secret);
    return true;
  } catch {
    return false;
  }
}

/**
 * Auth redirects run here, before rendering: with Cache Components a page answers
 * `200` before a `redirect()` in the page can run, which would then happen client-side.
 */
export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const needsAuth =
    pathname === "/settings" ||
    pathname === "/editor" ||
    pathname.startsWith("/editor/") ||
    (pathname === "/" && searchParams.get("feed") === "following");
  const guestOnly = pathname === "/login" || pathname === "/register";
  if (!needsAuth && !guestOnly) return NextResponse.next();

  const authed = await signedIn(request);
  if (needsAuth && !authed) return NextResponse.redirect(new URL("/login", request.url));
  if (guestOnly && authed && request.method === "GET") return NextResponse.redirect(new URL("/", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/settings", "/editor", "/editor/:path*", "/login", "/register"],
};
