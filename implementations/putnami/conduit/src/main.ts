import { api, application, authenticate, http, json, logger, staticFiles } from '@putnami/application';
import { sql } from '@putnami/database';
import { react } from '@putnami/web';
import { conduitMigrations } from './db/schema';
import { conduitTokenStrategy } from './server/auth';
import { ApiError } from './server/errors';

/** Answers a RealWorld error as `{ "errors": {...} }`; any other error keeps the default answer. */
function onError(error: unknown) {
  if (error instanceof ApiError) return json({ errors: error.errors }, { status: error.status });
  return undefined;
}

/** The default self-only policy, opened to the theme's fonts and icons and to avatar images. */
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://fonts.googleapis.com",
  "img-src 'self' data: https: http:",
  "font-src 'self' https://cdnjs.cloudflare.com https://fonts.gstatic.com",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

export const app = () => {
  const server = http({ onError, securityHeaders: { contentSecurityPolicy } });
  server.prepend(authenticate({ anyOf: [conduitTokenStrategy] }));
  return application()
    .use(logger())
    .use(server)
    .use(sql({ autoApply: true }))
    .use(conduitMigrations)
    .use(staticFiles())
    .use(api({ prefix: '/api' }))
    .use(react());
};
