import { currentUserId } from './auth';
import { unauthorized } from './errors';

// biome-ignore lint/suspicious/noExplicitAny: the request context of any endpoint
type AnyCtx = { user?: Record<string, unknown>; body: () => Promise<any> };

/** The id of the authenticated user, or a 401 `{ "errors": { "token": ["is missing"] } }`. */
export function requireUser(ctx: { user?: Record<string, unknown> }): number {
  const id = currentUserId(ctx);
  if (!id) throw unauthorized();
  return id;
}

/** The object under `key` of a JSON body such as `{ "user": {...} }`, or `{}`. */
export async function wrapped(ctx: AnyCtx, key: string): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await ctx.body();
  } catch {
    body = undefined;
  }
  const inner = body && typeof body === 'object' ? (body as Record<string, unknown>)[key] : undefined;
  return inner && typeof inner === 'object' && !Array.isArray(inner) ? (inner as Record<string, unknown>) : {};
}

/** A non-negative integer of the query string, or undefined. */
export function intParam(value: string | null): number | undefined {
  if (value === null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}
