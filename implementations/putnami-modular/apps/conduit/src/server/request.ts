import type { HttpRequestContext } from '@putnami/application';
import { invalid } from 'kernel';

/** The id of the signed-in user, set by the identity module's authentication. */
export const userIdOf = (ctx: { user?: unknown }): string | undefined => {
  const sub = (ctx.user as { sub?: unknown } | undefined)?.sub;
  return typeof sub === 'string' ? sub : undefined;
};

/** The signed-in user's id on a route that `.secure()` guards. */
export const requireUserId = (ctx: { user?: unknown }): string => userIdOf(ctx) as string;

/**
 * Reads the `{ "<wrapper>": { ... } }` body of a RealWorld request. A body
 * that does not parse or lacks the wrapper answers 422.
 */
export async function wrapped<T extends object>(
  ctx: { req: HttpRequestContext['req'] },
  wrapper: string,
): Promise<Partial<T>> {
  let body: unknown;
  try {
    body = await ctx.req.json();
  } catch {
    throw invalid('body', 'is invalid');
  }
  const inner = (body as Record<string, unknown> | null)?.[wrapper];
  if (!inner || typeof inner !== 'object' || Array.isArray(inner)) throw invalid(wrapper, "can't be blank");
  return inner as Partial<T>;
}

export const queryOf = (ctx: { req: HttpRequestContext['req'] }) => new URL(ctx.req.url).searchParams;

export const intOf = (value: string | null): number | undefined => {
  if (value === null || value.trim() === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};
