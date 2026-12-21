import {
  api,
  application,
  authenticate,
  composeModules,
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
import { identityModule, jwtSecret, SESSION_COOKIE } from 'identity';
import { profilesModule } from 'profiles';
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

/** Answers every API refusal in the RealWorld error format. */
function onError(error: unknown) {
  if (error instanceof UnauthorizedException) return json({ errors: { token: ['is missing'] } }, { status: 401 });
  if (isHttpException(error)) {
    const body = error.getResponse();
    if (typeof body === 'object' && body !== null && 'errors' in body) {
      return json(body, { status: error.getStatus() });
    }
  }
  return undefined;
}

/**
 * The application composes the four domain modules, serves the RealWorld API under /api and the
 * server-rendered frontend. The API reads `Authorization: Token <jwt>`; the pages read the same
 * token from the httpOnly session cookie.
 */
export const app = () =>
  application()
    .use(logger())
    .use(
      http({ onError }).prepend(
        authenticate({
          anyOf: [
            hmacJwtStrategy({ secret: jwtSecret(), scheme: 'Token', cookie: SESSION_COOKIE }),
            hmacJwtStrategy({ secret: jwtSecret() }),
          ],
        }),
      ),
    )
    .use(sql({ autoApply: true }))
    .use(
      composeModules([identityModule(), profilesModule(), articlesModule(), commentsModule(), bookmarksModule()], {
        name: 'conduit-domains',
      }),
    )
    .use(api({ prefix: '/api' }))
    .use(staticFiles())
    .use(new DemoSeedPlugin())
    .use(react({ securityHeaders: { contentSecurityPolicy } }));
