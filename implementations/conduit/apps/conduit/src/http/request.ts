/** The minimal request context the helpers read: the raw request and the authenticated principal. */
interface RequestLike {
  req: Request;
  user?: { sub?: unknown } | undefined;
}

/** The object under `key` of a JSON body (`{"user": {...}}`), or an empty object for a missing or malformed body. */
export async function bodyPart(ctx: RequestLike, key: string): Promise<Record<string, unknown>> {
  try {
    const body = (await ctx.req.json()) as Record<string, unknown> | null;
    const part = body?.[key];
    return typeof part === 'object' && part !== null ? (part as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** The id of the signed-in user, from the verified token, if any. */
export function viewerId(ctx: { user?: { sub?: unknown } | undefined }): string | undefined {
  const sub = ctx.user?.sub;
  return typeof sub === 'string' ? sub : undefined;
}

/** The id of the signed-in user, for a route that `.secure()` already guards. */
export function signedInId(ctx: { user?: { sub?: unknown } | undefined }): string {
  return viewerId(ctx) ?? '';
}
