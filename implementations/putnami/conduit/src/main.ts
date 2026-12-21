import { api, application, http, json, logger, staticFiles, UnauthorizedException } from '@putnami/application';
import { provideRepository, repositoryToken, sql } from '@putnami/database';
import { react } from '@putnami/web';
import { ArticleService } from './articles/articles.service';
import { articlesMigrations } from './articles/articles.table';
import { identity } from './auth/jwt';
import { CommentService } from './comments/comments.service';
import { commentsMigrations } from './comments/comments.table';
import { DomainError } from './lib/errors';
import { seedPlugin } from './seed/seed';
import { UserService } from './users/users.service';
import { UsersTable, usersMigrations } from './users/users.table';

/** The theme's fonts and icons load from their CDNs; avatars are any https image. */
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

/** Answers API errors in the RealWorld format: `{ "errors": { "<field>": ["<message>"] } }`. */
function onError(error: unknown, ctx: { req: Request }) {
  if (!new URL(ctx.req.url).pathname.startsWith('/api/')) return undefined;
  if (error instanceof DomainError) return json(error.body, { status: error.status });
  if (error instanceof UnauthorizedException) return json({ errors: { token: ['is missing'] } }, { status: 401 });
  return undefined;
}

export const app = () =>
  application()
    .use(logger())
    .use(http({ onError }).prepend(identity))
    .use(sql({ autoApply: true }))
    .use(usersMigrations)
    .use(articlesMigrations)
    .use(commentsMigrations)
    .use(seedPlugin)
    .register(provideRepository(UsersTable))
    .provide(UserService, { deps: [repositoryToken(UsersTable)] })
    .provide(ArticleService)
    .provide(CommentService, { deps: [ArticleService] })
    .use(staticFiles())
    .use(api({ prefix: '/api' }))
    .use(react({ securityHeaders: { contentSecurityPolicy } }));
