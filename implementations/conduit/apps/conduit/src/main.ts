import {
  api,
  application,
  authenticate,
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
import { accountModule } from './account';
import { articlesModule } from './articles';
import { blocksModule } from './blocks';
import { bookmarksModule } from './bookmarks';
import { commentsModule } from './comments';
import { signOutDeletedUsers } from './http/deleted-users';
import { identityModule, jwtSecret, SESSION_COOKIE } from './identity';
import { notificationsModule } from './notifications';
import { profilesModule } from './profiles';
import { searchModule } from './search';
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

/** The fields of a rejected input, `query.limit must be …`, as RealWorld errors: `{"limit": ["must be …"]}`. */
function inputErrors(issues: readonly { field: string; message: string }[]): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const { field, message } of issues) {
    const name = field.replace(/^(query|params|body)\./, '');
    errors[name] = [...(errors[name] ?? []), message.replace(`${field} `, '')];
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
 * Serves the RealWorld API under /api and the server-rendered frontend. The API reads
 * `Authorization: Token <jwt>`; the pages read the same token from the httpOnly session cookie.
 */
export const app = () =>
  application()
    .use(logger())
    .use(
      http({ onError })
        .prepend(
          authenticate({
            anyOf: [
              hmacJwtStrategy({ secret: jwtSecret(), scheme: 'Token', cookie: SESSION_COOKIE }),
              hmacJwtStrategy({ secret: jwtSecret() }),
            ],
          }),
        )
        .use(signOutDeletedUsers),
    )
    .use(sql({ autoApply: true }))
    .use(identityModule())
    .use(blocksModule())
    .use(profilesModule())
    .use(articlesModule())
    .use(commentsModule())
    .use(bookmarksModule())
    .use(searchModule())
    .use(notificationsModule())
    .use(accountModule())
    .use(api({ prefix: '/api' }))
    .use(staticFiles())
    .use(new DemoSeedPlugin())
    .use(react({ securityHeaders: { contentSecurityPolicy } }));
