import { unauthorized } from '../lib/errors';

interface WithUser {
  user?: { sub?: unknown } | undefined;
}

/** The id of the signed-in user of a request, from its token or its session cookie. */
export function viewerId(ctx: WithUser): number | undefined {
  const id = Number(ctx.user?.sub);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

/** The id of the signed-in user; a request without one answers 401. */
export function requireViewer(ctx: WithUser): number {
  const id = viewerId(ctx);
  if (id === undefined) throw unauthorized();
  return id;
}
