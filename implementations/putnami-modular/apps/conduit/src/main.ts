import { api, application, authenticate, composeModules, hmacJwtStrategy, http, logger, staticFiles } from '@putnami/application';
import { sql } from '@putnami/database';
import { react } from '@putnami/web';
import { articlesModule } from 'articles';
import { commentsModule } from 'comments';
import { identityModule, JwtConfig } from 'identity';
import { profilesModule } from 'profiles';
import { useConfig } from '@putnami/runtime';
import { cookieTokenStrategy } from './server/auth';
import { onError } from './server/errors';

/**
 * The domains compose as one DI unit: each module's `require()` is met by the
 * public services of another. `/api` endpoints and the pages inject the same
 * services.
 */
export const domains = () =>
  composeModules([identityModule(), profilesModule(), articlesModule(), commentsModule()], { name: 'conduit' });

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
    .use(staticFiles())
    .use(api({ prefix: '/api' }))
    .use(react());
};
