import { HttpResponse } from '@putnami/application';
import { SESSION_COOKIE } from './jwt';

const secure = process.env['NODE_ENV'] === 'production' ? '; Secure' : '';

/** A 303 redirect that sets the session cookie of the pages to `token`, or clears it. */
export function redirectWithSession(location: string, token: string | null): HttpResponse {
  const cookie = token
    ? `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure}`
    : `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
  return HttpResponse.redirect(location, 303).pushHeader('Set-Cookie', cookie);
}
