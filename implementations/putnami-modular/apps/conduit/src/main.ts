import {
  api,
  application,
  authenticate,
  BadRequestException,
  hmacJwtStrategy,
  http,
  json,
  logger,
  staticFiles,
  UnauthorizedException,
} from '@putnami/application';
import { articlesModule } from 'articles';
import { bookmarksModule } from 'bookmarks';
import { commentsModule } from 'comments';
import { sql } from '@putnami/database';
import { fieldErrors, identityModule, jwtSecret, SESSION_COOKIE } from 'identity';
import { profilesModule } from 'profiles';
import { react } from '@putnami/web';
import { DemoSeed } from './lib/seed';

const isApi = (url: string) => new URL(url).pathname.startsWith('/api/');

/** RealWorld error bodies for the API: `{"errors": {"<field>": ["<message>"]}}`. */
const onError = (error: unknown, ctx: { req: { url: string } }) => {
  if (!isApi(ctx.req.url)) return undefined;
  if (error instanceof UnauthorizedException) return json({ errors: { token: ['is missing'] } }, { status: 401 });
  const errors = fieldErrors(error);
  if (errors && error instanceof Error && 'getStatus' in error) {
    return json({ errors }, { status: (error as { getStatus(): number }).getStatus() });
  }
  if (error instanceof BadRequestException) return json({ errors: { body: ['is invalid'] } }, { status: 422 });
  return undefined;
};

const secret = jwtSecret();

export const app = () =>
  application()
    .use(logger())
    .use(
      http({ onError }).prepend(
        authenticate({
          anyOf: [hmacJwtStrategy({ secret, scheme: 'Token', cookie: SESSION_COOKIE }), hmacJwtStrategy({ secret })],
        }),
      ),
    )
    .use(sql({ autoApply: true }))
    .use(identityModule)
    .use(profilesModule)
    .use(articlesModule)
    .use(commentsModule)
    .use(bookmarksModule)
    .use(new DemoSeed())
    .use(api({ prefix: '/api' }))
    .use(staticFiles())
    .use(react());
