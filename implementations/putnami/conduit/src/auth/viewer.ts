/** The id of the signed-in user of a request context, from the verified token's subject. */
export function viewerId(ctx: { user?: { sub?: unknown } | undefined }): string | null {
  const sub = ctx.user?.sub;
  return typeof sub === 'string' && sub !== '' ? sub : null;
}
