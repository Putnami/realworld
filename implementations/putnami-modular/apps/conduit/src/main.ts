import { api, application, composeModules, http, logger, module, staticFiles } from '@putnami/application';
import { sql } from '@putnami/database';
import { react } from '@putnami/web';
import { articlesModule } from 'articles';
import { bookmarksModule } from 'bookmarks';
import { commentsModule } from 'comments';
import { IdentityService, identityModule } from 'identity';
import { profilesModule } from 'profiles';
import { DemoSeed } from './lib/seed';
import { Session } from './lib/session';

/**
 * The default self-only policy, opened to what the RealWorld templates load:
 * the icon and font stylesheets of their CDNs, and user avatars from any https host.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://fonts.googleapis.com",
  "img-src 'self' data: https:",
  "font-src 'self' https://cdnjs.cloudflare.com https://fonts.gstatic.com",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/** The session: the request's viewer, resolved from its token by the identity domain, for the API and the pages. */
const sessionModule = module('session')
  .require(IdentityService)
  .provide(Session, { deps: [IdentityService], visibility: 'public' });

/**
 * Conduit: the domain modules, composed so that each one's public services
 * satisfy the others' requirements, the API under /api and the pages.
 */
export const app = () =>
  application()
    .use(logger())
    .use(http({ securityHeaders: { contentSecurityPolicy: CSP } }))
    .use(sql({ autoApply: true }))
    .use(
      composeModules([identityModule, profilesModule, articlesModule, commentsModule, bookmarksModule, sessionModule], {
        name: 'conduit',
      }),
    )
    .use(new DemoSeed())
    .use(staticFiles())
    .use(api({ prefix: '/api' }))
    .use(react());
