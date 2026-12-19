import { conduitError } from 'identity';

/** The id of the signed-in user; `.secure()` routes always have one. */
export function currentUserId(ctx: { user?: { sub?: string } | undefined }): string {
  const id = ctx.user?.sub;
  if (!id) throw conduitError(401, 'token', 'is missing');
  return id;
}

/** The id of the signed-in user, if any. */
export function viewerId(ctx: { user?: { sub?: string } | undefined }): string | undefined {
  return ctx.user?.sub;
}

/** The object under `key` of a JSON body (`{"user": {...}}`), or a 422 when it is missing. */
export async function bodyOf(req: Request, key: string): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw conduitError(422, 'body', 'is not valid JSON');
  }
  const value = (body as Record<string, unknown> | null)?.[key];
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw conduitError(422, key, "can't be blank");
  return value as Record<string, unknown>;
}

/** A non-negative integer query parameter, or undefined. */
export function intParam(value: string | undefined): number | undefined {
  if (value === undefined || value === '') return undefined;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : undefined;
}
