import { HttpResponse } from '@putnami/application';
import { sessionCookie } from './jwt';

/** Signs the browser in with this token and sends it to `to`. */
export function signIn(token: string, to = '/') {
  return HttpResponse.redirect(to, 303).pushHeader('Set-Cookie', sessionCookie(token));
}
