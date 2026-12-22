import {
  api,
  application,
  authenticate,
  type HttpMiddleware,
  hmacJwtStrategy,
  http,
  isHttpException,
  json,
  logger,
  staticFiles,
  UnauthorizedException,
} from '@putnami/application';
import { sql } from '@putnami/database';
import { react } from '@putnami/web';
import { articlesModule } from 'articles';
import { bookmarksModule } from 'bookmarks';
import { commentsModule } from 'comments';
import { identityModule, jwtSecret, SESSION_COOKIE, UserService } from 'identity';
import { notificationsModule } from 'notifications';
import { profilesModule } from 'profiles';
import { searchModule } from 'search';
import { viewerId } from './http/request';
import { DemoSeedPlugin } from './seed';

/** The default policy, opened to the theme's fonts and icons and to avatars on any https host. */
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://fonts.googleapis.com",
  "font-src 'self' https://cdnjs.cloudflare.com https://fonts.gstatic.com",
  "img-src 'self' data: https:",
  "connect-src 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/** The errors of an input its schema refused, such as `query.limit must be an integer`, by field. */
function inputErrors(refused: readonly { field: string; message: string }[]): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const { field, message } of refused) {
    const name = field.split('.').pop() || 'input';
    const list = errors[name] ?? [];
    list.push(message.startsWith(`${field} `) ? message.slice(field.length + 1) : message);
    errors[name] = list;
  }
  return errors;
}

/** Answers every API refusal in the RealWorld error format. */
function onError(error: unknown) {
  if (error instanceof UnauthorizedException) return json({ errors: { token: ['is missing'] } }, { status: 401 });
  if (isHttpException(error)) {
    const body = error.getResponse();
    if (typeof body === 'object' && body !== null && 'errors' in body) {
      const errors = Array.isArray(body.errors) ? inputErrors(body.errors) : body.errors;
      return json({ errors }, { status: error.getStatus() });
    }
  }
  return undefined;
}

/**
 * Signs out the token of a deleted account, which verifies until it expires. A strategy of `authenticate`
 * could not: it answers a failing database as a missing token, and this answers a 500.
 */
const existingUserOnly =
  (users: () => UserService): HttpMiddleware =>
  async (ctx, next) => {
    const id = viewerId(ctx);
    if (id && !(await users().byId(id))) ctx.user = undefined;
    return next();
  };

/**
 * Serves the RealWorld API under /api and the server-rendered frontend. The API reads
 * `Authorization: Token <jwt>`; the pages read the same token from the httpOnly session cookie.
 */
export const app = () => {
  const root = application();
  return root
    .use(logger())
    .use(
      http({ onError })
        .prepend(existingUserOnly(() => root.context.get(UserService)))
        .prepend(
          authenticate({
            anyOf: [
              hmacJwtStrategy({ secret: jwtSecret(), scheme: 'Token', cookie: SESSION_COOKIE }),
              hmacJwtStrategy({ secret: jwtSecret() }),
            ],
          }),
        ),
    )
    .use(sql({ autoApply: true }))
    .use(identityModule())
    .use(profilesModule())
    .use(articlesModule())
    .use(commentsModule())
    .use(bookmarksModule())
    .use(notificationsModule())
    .use(searchModule())
    .use(api({ prefix: '/api' }))
    .use(staticFiles())
    .use(new DemoSeedPlugin())
    .use(react({ securityHeaders: { contentSecurityPolicy } }));
};
