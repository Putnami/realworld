import type { Session } from 'identity';

/** The RealWorld user object: exactly five keys, never the internal id. */
export function userJson(session: Session) {
  return {
    user: {
      username: session.username,
      email: session.email,
      bio: session.bio,
      image: session.image,
      token: session.token,
    },
  };
}

/** Reads `{ <key>: {...} }` from a JSON body, tolerating a missing or malformed envelope. */
export function envelope(body: unknown, key: string): Record<string, unknown> {
  if (body && typeof body === 'object' && key in body) {
    const inner = (body as Record<string, unknown>)[key];
    if (inner && typeof inner === 'object') return inner as Record<string, unknown>;
  }
  return {};
}
