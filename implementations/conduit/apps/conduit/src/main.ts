import {
  type AuthStrategy,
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
import { identityModule, jwtSecret, SESSION_COOKIE, UserService } from './identity';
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
 * Serves the RealWorld API under /api and the server-rendered frontend. The API reads
 * `Authorization: Token <jwt>`; the pages read the same token from the httpOnly session cookie.
 */
export const app = () => {
  const root = application();
  // A token outlives the account it names: it authenticates only while the user exists.
  const existing =
    (strategy: AuthStrategy): AuthStrategy =>
    async (ctx) => {
      const principal = await strategy(ctx);
      const known = principal?.sub ? await root.context.get(UserService).byId(principal.sub) : undefined;
      return known ? principal : undefined;
    };
  return root
    .use(logger())
    .use(
      http({ onError }).prepend(
        authenticate({
          anyOf: [
            existing(hmacJwtStrategy({ secret: jwtSecret(), scheme: 'Token', cookie: SESSION_COOKIE })),
            existing(hmacJwtStrategy({ secret: jwtSecret() })),
          ],
        }),
      ),
    )
    .use(sql({ autoApply: true }))
    .use(identityModule())
    .use(blocksModule())
    .use(profilesModule())
    .use(articlesModule())
    .use(commentsModule())
    .use(bookmarksModule())
    .use(notificationsModule())
    .use(searchModule())
    .use(accountModule())
    .use(api({ prefix: '/api' }))
    .use(staticFiles())
    .use(new DemoSeedPlugin())
    .use(react({ securityHeaders: { contentSecurityPolicy } }));
};
