import { HttpResponse, redirect } from '@putnami/application';
import { sessionCookie } from './jwt';
import { viewerId } from './viewer';

/** The viewer id of a page request, or a redirect to the login page. */
export function requireViewer(ctx: { user?: { sub?: unknown } | undefined }): string {
  const id = viewerId(ctx);
  if (!id) redirect('/login', 303);
  return id as string;
}

/** A 303 redirect that signs the browser in with this token, or out with null. */
export function redirectWithSession(location: string, token: string | null): HttpResponse {
  return HttpResponse.redirect(location, 303).pushHeader('Set-Cookie', sessionCookie(token));
}

/** A local path to come back to, or the fallback: never another origin. */
export function localPath(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : fallback;
}
