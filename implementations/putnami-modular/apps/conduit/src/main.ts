import {
  api,
  application,
  composeModules,
  HttpException,
  http,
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
import { identityAuthentication, identityModule } from 'identity';
import { profilesModule } from 'profiles';
import { DemoSeed } from './server/seed';

/** Answers every refusal in the RealWorld error body: `{"errors": {"<field>": ["<message>"]}}`. */
function onError(error: unknown) {
  if (error instanceof UnauthorizedException) return json({ errors: { token: ['is missing'] } }, { status: 401 });
  if (error instanceof HttpException) {
    const body = error.getResponse() as { errors?: unknown };
    if (body && typeof body === 'object' && body.errors && !Array.isArray(body.errors)) {
      return json(body, { status: error.getStatus() });
    }
  }
  return undefined;
}

/** The pages load the theme's fonts and icons from their CDNs, and user avatars from any https URL. */
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://fonts.googleapis.com",
  "font-src 'self' data: https://cdnjs.cloudflare.com https://fonts.gstatic.com",
  "img-src 'self' data: https:",
  "connect-src 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/** The Conduit application: the domain modules, the API under /api and the pages. */
export const app = () =>
  application()
    .use(logger())
    .use(http({ onError }).prepend(identityAuthentication()))
    .use(sql({ autoApply: true }))
    .use(
      composeModules([identityModule, profilesModule, articlesModule, commentsModule, bookmarksModule], {
        name: 'conduit.domains',
      }),
    )
    .use(new DemoSeed())
    .use(staticFiles())
    .use(api({ prefix: '/api' }))
    .use(react({ securityHeaders: { contentSecurityPolicy } }));
