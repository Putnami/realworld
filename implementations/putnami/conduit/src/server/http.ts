import { endpoint, json, type Principal } from '@putnami/application';

/** The signed-in user's id, from the verified token's `sub` claim. */
export const viewerIdOf = (user: Principal | undefined | null): number | null => {
  const id = Number(user?.sub);
  return Number.isInteger(id) && id > 0 ? id : null;
};

/** The id of a route that `.secure()` guards: the guard already answered 401 without one. */
export const userIdOf = (user: Principal | undefined | null): number => viewerIdOf(user) ?? 0;

/** Every API route: token-authenticated, so it needs no CSRF token. */
export const apiEndpoint = () => endpoint().csrfExempt();

export const created = <T>(data: T) => json(data, { status: 201 });

/** The JSON body under its RealWorld envelope key, such as `{ "user": {...} }`. */
export const envelope = (body: unknown, key: string): Record<string, unknown> | undefined => {
  if (!body || typeof body !== 'object') return undefined;
  const inner = (body as Record<string, unknown>)[key];
  return inner && typeof inner === 'object' ? (inner as Record<string, unknown>) : undefined;
};
