import { api, application, composeModules, HttpException, http, json, logger, staticFiles, UnauthorizedException } from '@putnami/application';
import { sql } from '@putnami/database';
import { react } from '@putnami/web';
import { articlesModule } from 'articles';
import { commentsModule } from 'comments';
import { identityAuthentication, identityModule } from 'identity';
import { profilesModule } from 'profiles';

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

/** The Conduit application: the four domain modules, the API under /api and the pages. */
export const app = () =>
  application()
    .use(logger())
    .use(http({ onError }).prepend(identityAuthentication()))
    .use(sql({ autoApply: true }))
    .use(composeModules([identityModule, profilesModule, articlesModule, commentsModule], { name: 'conduit.domains' }))
    .use(staticFiles())
    .use(api({ prefix: '/api' }))
    .use(react());
