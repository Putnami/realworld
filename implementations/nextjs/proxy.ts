import { NextResponse, type NextRequest } from "next/server";
import { verifyToken } from "@/lib/auth";
import { SESSION_COOKIE } from "@/lib/session-cookie";

/** Sends signed-out visitors of pages that need a session to /login before anything renders. */
export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const needsSession =
    pathname === "/settings" ||
    pathname === "/bookmarks" ||
    pathname === "/editor" ||
    pathname.startsWith("/editor/") ||
    (pathname === "/" && searchParams.get("feed") === "following");
  if (!needsSession) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token && (await verifyToken(token)) !== null) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/", "/settings", "/bookmarks", "/editor", "/editor/:path*"],
};
