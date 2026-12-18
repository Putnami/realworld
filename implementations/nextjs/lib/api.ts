import "server-only";
import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { AppError, unauthorized, unprocessable } from "./errors";
import { verifyToken } from "./auth";

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export const noContent = () => new Response(null, { status: 204 });

/** Runs a handler and maps domain errors to RealWorld JSON error responses. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  // API responses depend on the request and the database: never prerender them.
  await connection();
  try {
    return await fn();
  } catch (err) {
    // Let Next.js control-flow errors (prerender bail-outs, redirects) through.
    unstable_rethrow(err);
    if (err instanceof AppError) return json({ errors: err.errors }, err.status);
    console.error(err);
    return json({ errors: { server: ["unexpected error"] } }, 500);
  }
}

function bearer(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = /^(?:Token|Bearer)\s+(.+)$/i.exec(header.trim());
  return match ? match[1] : "";
}

/** The authenticated user id, or a 401. */
export async function requireUserId(request: Request): Promise<number> {
  const token = bearer(request);
  if (token === null) throw unauthorized("is missing");
  const id = token ? await verifyToken(token) : null;
  if (id === null) throw unauthorized("is invalid");
  return id;
}

/** The authenticated user id when a valid token is sent; a 401 for a bad token. */
export async function optionalUserId(request: Request): Promise<number | null> {
  if (bearer(request) === null) return null;
  return requireUserId(request);
}

export async function readBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw unprocessable({ body: ["is not valid JSON"] });
  }
}

export function intParam(value: string | null): number | undefined {
  if (value === null || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}
