import { HttpResponse, redirect } from '@putnami/application';
import { DomainError } from 'kernel';
import { viewerId } from './auth';

/** In a loader or an action: the signed-in user's id, or a redirect to the login page. */
export function requireViewerOrLogin(ctx: { user?: { sub?: unknown } | undefined }): number {
  const id = viewerId(ctx);
  if (id === undefined) throw redirect('/login', 303);
  return id;
}

/** Turns a business-rule failure into the messages a form shows, e.g. "email is invalid". */
export function formErrors(error: unknown): string[] {
  if (error instanceof DomainError) return [`${error.field} ${error.detail}`];
  throw error;
}

export function redirectWithCookie(location: string, cookie: string): HttpResponse {
  return HttpResponse.redirect(location, 303).pushHeader('Set-Cookie', cookie);
}
