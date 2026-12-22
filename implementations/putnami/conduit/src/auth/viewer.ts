/** The id of the authenticated user of a request, from the `sub` claim its token carries. */
export const viewerOf = (ctx: { user?: { sub?: unknown } | undefined }): string | undefined =>
  typeof ctx.user?.sub === 'string' ? ctx.user.sub : undefined;

/** The id of the authenticated user, for a route that `.secure()` already guards. */
export const requireViewer = (ctx: { user?: { sub?: unknown } | undefined }): string => {
  const id = viewerOf(ctx);
  if (!id) throw new Error('A secured route ran without an identity');
  return id;
};
