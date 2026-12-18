import {
  api,
  application,
  authenticate,
  composeModules,
  hmacJwtStrategy,
  http,
  logger,
  staticFiles,
} from '@putnami/application';
import { sql } from '@putnami/database';
import { useConfig } from '@putnami/runtime';
import { react } from '@putnami/web';
import { articlesModule } from 'articles';
import { bookmarksModule } from 'bookmarks';
import { commentsModule } from 'comments';
import { identityModule, JwtConfig } from 'identity';
import { profilesModule } from 'profiles';
import { cookieTokenStrategy } from './server/auth';
import { onError } from './server/errors';
import { demoSeed } from './server/seed';

/**
 * The domains compose as one DI unit: each module's `require()` is met by the
 * public services of another. `/api` endpoints and the pages inject the same
 * services.
 */
export const domains = () =>
  composeModules([identityModule(), profilesModule(), articlesModule(), commentsModule(), bookmarksModule()], {
    name: 'conduit',
  });

/** The default policy, opened to the theme's icon and font stylesheets and to avatar images on any HTTPS host. */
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

export const app = () => {
  const secret = useConfig(JwtConfig).secret;
  return application()
    .use(logger())
    .use(
      http({ onError }).prepend(
        authenticate({ anyOf: [hmacJwtStrategy({ secret, scheme: 'Token' }), cookieTokenStrategy(secret)] }),
      ),
    )
    .use(sql({ autoApply: true }))
    .use(domains())
    .use(demoSeed())
    .use(staticFiles())
    .use(api({ prefix: '/api' }))
    .use(react({ securityHeaders: { contentSecurityPolicy } }));
};
