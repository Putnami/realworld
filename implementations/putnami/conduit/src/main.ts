import { api, application, http, json, logger, staticFiles } from '@putnami/application';
import { sql } from '@putnami/database';
import { react } from '@putnami/web';
import { conduitMigrations } from './db/schema';
import { identity } from './server/auth';
import { ApiError } from './server/errors';
import { seedPlugin } from './server/seed';

/** The default policy, opened to the theme's CDN fonts and icons and to avatars hosted anywhere over HTTPS. */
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

/** Answers API errors in the RealWorld shape: `{ "errors": { "<field>": ["<message>"] } }`. */
function onError(error: unknown) {
  if (error instanceof ApiError) return json({ errors: error.errors }, { status: error.status });
  return undefined;
}

export const app = () =>
  application()
    .use(logger())
    .use(http({ onError }).prepend(identity()))
    .use(sql({ autoApply: true }))
    .use(conduitMigrations)
    .use(seedPlugin)
    .use(api({ prefix: '/api' }))
    .use(staticFiles())
    .use(react({ securityHeaders: { contentSecurityPolicy } }));
