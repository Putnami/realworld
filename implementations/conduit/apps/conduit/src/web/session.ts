import { HttpResponse } from '@putnami/application';
import { SESSION_COOKIE } from '../identity';

const MAX_AGE = 60 * 60 * 24 * 30;

/** A 303 redirect that stores the token in the session cookie. */
export function signInRedirect(location: string, token: string): HttpResponse {
  const cookie = `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}`;
  return HttpResponse.redirect(location, 303).pushHeader('Set-Cookie', cookie);
}

/** A 303 redirect that clears the session cookie. */
export function signOutRedirect(location: string): HttpResponse {
  return HttpResponse.redirect(location, 303).pushHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
  );
}

/** The errors of a RealWorld error, as `field message` lines, or a generic line. */
export function errorLines(error: unknown): string[] {
  const body = (error as { getResponse?: () => unknown })?.getResponse?.();
  const errors = (body as { errors?: Record<string, string[]> } | undefined)?.errors;
  if (!errors) throw error;
  return Object.entries(errors).flatMap(([field, messages]) => messages.map((m) => `${field} ${m}`));
}
