import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { NextRequest } from "next/server";
import { verifyToken } from "./auth";
import { ApiError, unauthorized, validationError } from "./errors";
import { findUserById, type UserRecord } from "./users";

/** Runs a route handler body, turning thrown ApiErrors into RealWorld error responses. */
export async function api(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    // Let Next.js internal control-flow errors (prerender bail-outs, redirects) through.
    unstable_rethrow(error);
    if (error instanceof ApiError) return Response.json(error.body, { status: error.status });
    console.error(error);
    return Response.json({ errors: { server: ["internal error"] } }, { status: 500 });
  }
}

export const json = (data: unknown, status = 200) => Response.json(data, { status });
export const noContent = () => new Response(null, { status: 204 });

export async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw validationError({ body: ["is invalid JSON"] });
  }
}

function bearer(request: NextRequest): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = /^(?:Token|Bearer)\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : "";
}

/** The authenticated user, or null when no Authorization header is sent. Invalid tokens are rejected. */
export async function optionalUser(request: NextRequest): Promise<{ user: UserRecord; token: string } | null> {
  const token = bearer(request);
  if (token === null) return null;
  const id = token ? await verifyToken(token) : null;
  const user = id ? await findUserById(id) : null;
  if (!user) throw unauthorized("token", "is invalid");
  return { user, token };
}

export async function requireUser(request: NextRequest): Promise<{ user: UserRecord; token: string }> {
  const auth = await optionalUser(request);
  if (!auth) throw unauthorized();
  return auth;
}
