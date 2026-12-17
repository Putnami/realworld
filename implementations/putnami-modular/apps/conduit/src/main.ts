import { api, application, composeModules, http, logger, module } from '@putnami/application';
import { sql } from '@putnami/database';
import { react } from '@putnami/web';
import { articlesModule } from 'articles';
import { commentsModule } from 'comments';
import { IdentityService, identityModule } from 'identity';
import { profilesModule } from 'profiles';
import { Session } from './lib/session';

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
    .use(http())
    .use(sql({ autoApply: true }))
    .use(composeModules([identityModule, profilesModule, articlesModule, commentsModule, sessionModule], { name: 'conduit' }))
    .use(api({ prefix: '/api' }))
    .use(react());
