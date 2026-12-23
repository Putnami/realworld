import { api, application, http, json, logger, staticFiles, UnauthorizedException } from '@putnami/application';
import { sql } from '@putnami/database';
import { react } from '@putnami/web';
import { articlesModule } from 'articles';
import { bookmarksModule } from 'bookmarks';
import { commentsModule } from 'comments';
import { identityAuthentication, identityModule } from 'identity';
import { DomainError } from 'kernel';
import { profilesModule } from 'profiles';
import { demoSeed } from './seed';

const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://fonts.googleapis.com",
  "font-src 'self' data: https://cdnjs.cloudflare.com https://fonts.gstatic.com",
  "img-src 'self' data: https: http:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/** Maps the domain errors and the refusals of `.secure()` to the RealWorld error body. */
const onError = (error: unknown) => {
  if (error instanceof DomainError) return json({ errors: error.errors }, { status: error.status });
  if (error instanceof UnauthorizedException) return json({ errors: { token: ['is missing'] } }, { status: 401 });
  return undefined;
};

export const app = () =>
  application()
    .use(logger())
    .use(http({ onError }).prepend(identityAuthentication()))
    .use(sql({ autoApply: true }))
    .use(identityModule)
    .use(profilesModule)
    .use(articlesModule)
    .use(commentsModule)
    .use(bookmarksModule)
    .use(demoSeed())
    .use(staticFiles())
    .use(api({ prefix: '/api' }))
    .use(react({ securityHeaders: { contentSecurityPolicy } }));
