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
import { sql } from '@putnami/database';
import { react } from '@putnami/web';
import { ArticleRepository } from './articles/articles.repository';
import { ArticleService } from './articles/articles.service';
import { articlesMigrations } from './articles/articles.table';
import { JWT_SECRET, SESSION_COOKIE } from './auth/jwt';
import { CommentRepository } from './comments/comments.repository';
import { CommentService } from './comments/comments.service';
import { commentsMigrations } from './comments/comments.table';
import { ConduitError } from './domain/errors';
import { seedMigrations } from './seed/seed.migrations';
import { UserRepository } from './users/users.repository';
import { UserService } from './users/users.service';
import { usersMigrations } from './users/users.table';

/** Answers the API's failures in the RealWorld shape, `{"errors": {"<field>": ["<message>"]}}`. */
const onError = (error: unknown) => {
  if (error instanceof ConduitError) return json({ errors: error.errors }, { status: error.status });
  if (error instanceof UnauthorizedException) return json({ errors: { token: ['is missing'] } }, { status: 401 });
  if (error instanceof BadRequestException) {
    const body = error.getResponse() as { errors?: { field: string; message: string }[]; message?: string };
    const errors: Record<string, string[]> = {};
    for (const e of body?.errors ?? []) {
      const field = e.field.replace(/^(body|query|params)\./, '');
      errors[field] = [...(errors[field] ?? []), e.message];
    }
    if (Object.keys(errors).length === 0) errors['body'] = [body?.message ?? 'is invalid'];
    return json({ errors }, { status: 422 });
  }
  return undefined;
};

/** The default policy, opened to the theme's icon font and fonts, and to avatars at any HTTPS address. */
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

const identity = authenticate({
  anyOf: [
    hmacJwtStrategy({ secret: JWT_SECRET, scheme: 'Token', cookie: SESSION_COOKIE }),
    hmacJwtStrategy({ secret: JWT_SECRET }),
  ],
});

export const app = () =>
  application()
    .use(logger())
    .use(http({ onError }).prepend(identity))
    .use(sql({ autoApply: true }))
    .use(usersMigrations)
    .use(articlesMigrations)
    .use(commentsMigrations)
    .use(seedMigrations)
    .provide(UserRepository)
    .provide(ArticleRepository)
    .provide(CommentRepository)
    .provide(UserService, { deps: [UserRepository] })
    .provide(ArticleService, { deps: [ArticleRepository] })
    .provide(CommentService, { deps: [CommentRepository, ArticleService] })
    .use(api({ prefix: '/api' }))
    .use(staticFiles())
    .use(react({ securityHeaders: { contentSecurityPolicy } }));
