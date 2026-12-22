import { UnauthorizedException } from '@putnami/application';

interface WithUser {
  user?: { sub?: string } | undefined;
}

/** The signed-in user's id; `.secure()` guarantees one on the routes that call it. */
export const userId = (ctx: WithUser): string => {
  const sub = ctx.user?.sub;
  if (!sub) throw new UnauthorizedException();
  return sub;
};

/** The viewer's id when a valid token came with the request. */
export const viewerId = (ctx: WithUser): string | undefined => ctx.user?.sub || undefined;

/** The JSON body's object under `key` (`{"user": {...}}`), or an empty object. */
export const bodyOf = async (
  ctx: { req: { json(): Promise<unknown> } },
  key: string,
): Promise<Record<string, unknown>> => {
  const body = (await ctx.req.json().catch(() => ({}))) as Record<string, unknown> | null;
  const inner = body && typeof body === 'object' ? body[key] : undefined;
  return inner && typeof inner === 'object' && !Array.isArray(inner) ? (inner as Record<string, unknown>) : {};
};

export const numberParam = (value: string | null | undefined): number | undefined => {
  if (value === null || value === undefined || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

export const searchOf = (ctx: { req: { url: string } }) => new URL(ctx.req.url).searchParams;
