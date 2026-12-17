import { HttpResponse } from '@putnami/application';
import type { IdentityService } from 'identity';
import { isDomainError } from 'kernel';
import { SESSION_COOKIE, type Session } from './session';
import type { CurrentUser } from './view';

/** The signed-in user of the request, `null` when signed out or when its token names no user any more. */
export async function currentUser(session: Session, identity: IdentityService): Promise<CurrentUser | null> {
  const id = session.userId();
  const user = id ? await identity.findById(id) : undefined;
  return user ? { username: user.username, email: user.email, bio: user.bio, image: user.image } : null;
}

/** A form body, each field as its string value (the last one of a repeated field) or its list of values. */
export type Fields = Record<string, string | string[] | undefined>;

export const field = (fields: Fields, name: string): string => {
  const value = fields[name];
  return Array.isArray(value) ? (value[value.length - 1] ?? '') : (value ?? '');
};

export const list = (fields: Fields, name: string): string[] => {
  const value = fields[name];
  return value === undefined ? [] : Array.isArray(value) ? value : [value];
};

const THIRTY_DAYS = 60 * 60 * 24 * 30;

/** A 303 to `location`, which sets or clears the session cookie when asked. */
export function seeOther(location: string, session?: { token: string } | 'clear'): HttpResponse {
  const response = HttpResponse.redirect(location, 303);
  if (session === 'clear') {
    response.pushHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  } else if (session) {
    response.pushHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=${encodeURIComponent(session.token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${THIRTY_DAYS}`,
    );
  }
  return response;
}

/** The path and query of the request: where a form posted from, and where it goes back to. */
export function here(req: Request): string {
  const url = new URL(req.url);
  return `${url.pathname}${url.search}`;
}

/** The messages of a domain error, to show in a form's `.error-messages`; any other error is rethrown. */
export function messagesOf(error: unknown): string[] {
  if (isDomainError(error)) return error.messages();
  throw error;
}
