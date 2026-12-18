import { ApiError, tokenMissing } from './errors';

/** The object under `key` of a JSON body such as `{ "user": { ... } }`, or a 422. */
export function envelope(body: unknown, key: string): Record<string, unknown> {
  const inner = body && typeof body === 'object' ? (body as Record<string, unknown>)[key] : undefined;
  if (!inner || typeof inner !== 'object' || Array.isArray(inner)) throw ApiError.of(422, key, "can't be blank");
  return inner as Record<string, unknown>;
}

/**
 * The signed-in user's id, or a 401 in the RealWorld shape. Not `.secure()`: its 401
 * body (`{"error":"Unauthorized"}`) cannot be reshaped into `{"errors":{"token":[...]}}`.
 */
export const userId = (ctx: { user?: { sub?: string } | undefined }) => {
  const id = Number(ctx.user?.sub);
  if (!ctx.user?.sub || !Number.isInteger(id)) throw tokenMissing();
  return id;
};

/** The viewer's id when signed in, else 0, which matches no row. */
export const viewerId = (ctx: { user?: { sub?: string } | undefined }) => {
  const id = Number(ctx.user?.sub);
  return Number.isInteger(id) ? id : 0;
};

export const optionalInt = (value: string | null) => (value === null || value === '' ? undefined : Number(value));
