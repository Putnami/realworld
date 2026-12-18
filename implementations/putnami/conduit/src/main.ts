import {
  api,
  application,
  type HttpMiddleware,
  http,
  json,
  logger,
  staticFiles,
  UnauthorizedException,
} from '@putnami/application';
import { sql } from '@putnami/database';
import { react } from '@putnami/web';
import { conduitMigrations } from './db/schema';
import { identity } from './server/auth';
import { ConduitService, DomainError } from './server/conduit';

const isApi = (url: string | undefined) => {
  const path = url ? new URL(url, 'http://localhost').pathname : '';
  return path === '/api' || path.startsWith('/api/');
};

/** RealWorld errors: `{ errors: { <field>: [<message>] } }` with the domain's status. */
const domainAnswers = new WeakSet<object>();
const onError = (error: unknown, ctx: { req?: { url?: string } } | undefined) => {
  if (error instanceof DomainError) {
    const answer = json({ errors: error.errors }, { status: error.status });
    domainAnswers.add(answer);
    return answer;
  }
  if (error instanceof UnauthorizedException && isApi(ctx?.req?.url)) {
    return json({ errors: { token: ['is missing'] } }, { status: 401 });
  }
  return undefined;
};

/** `.secure()` answers its own 401 body; RealWorld clients expect `{ errors: { token: ['is missing'] } }`. */
const realWorld401: HttpMiddleware = async (ctx, next) => {
  const response = await next();
  const status = (response as { status?: number } | undefined)?.status;
  if (status === 401 && isApi(ctx.req.url) && !domainAnswers.has(response as object)) {
    return json({ errors: { token: ['is missing'] } }, { status: 401 });
  }
  return response;
};

export const app = () =>
  application()
    .use(logger())
    .use(http({ onError }).prepend(identity()).use(realWorld401))
    .use(sql({ autoApply: true }))
    .use(conduitMigrations)
    .provide(ConduitService)
    .use(staticFiles())
    .use(api({ prefix: '/api' }))
    .use(react());
