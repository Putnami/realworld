/** Authentication: the JWT of the API and the session cookie of the pages. */
export { identity, JWT_SECRET, SESSION_COOKIE, signToken, tokenOf, userIdOf } from './jwt';
export { redirectWithSession } from './session';
