import {
  api,
  application,
  authenticate,
  ForbiddenException,
  hmacJwtStrategy,
  http,
  json,
  logger,
  staticFiles,
  UnauthorizedException,
} from '@putnami/application';
import { sql } from '@putnami/database';
import { react } from '@putnami/web';
import { ArticleService } from './articles/articles.service';
import { ArticlesRepository, articlesMigrations } from './articles/articles.table';
import { BookmarkService } from './bookmarks/bookmarks.service';
import { BookmarksRepository, bookmarksMigrations } from './bookmarks/bookmarks.table';
import { JWT_SECRET, sessionCookieStrategy } from './auth/jwt';
import { CommentService } from './comments/comments.service';
import { CommentsRepository, commentsMigrations } from './comments/comments.table';
import { AppError } from './lib/errors';
import { demoSeed } from './seed/demo.seed';
import { UserService } from './users/users.service';
import { UsersRepository, usersMigrations } from './users/users.table';

/** Answers the domain errors, and the refusals of `.secure()`, in the RealWorld error format. */
function onError(error: unknown) {
  if (error instanceof AppError) return json({ errors: error.errors }, { status: error.status });
  if (error instanceof UnauthorizedException) return json({ errors: { token: ['is missing'] } }, { status: 401 });
  if (error instanceof ForbiddenException) return json({ errors: { token: ['is not allowed'] } }, { status: 403 });
  return undefined;
}

const identity = authenticate({
  anyOf: [
    hmacJwtStrategy({ secret: JWT_SECRET, scheme: 'Token' }),
    hmacJwtStrategy({ secret: JWT_SECRET }),
    sessionCookieStrategy,
  ],
});

/** The default policy, widened to the icon and font stylesheets of the theme and to avatar URLs. */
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

export const app = () =>
  application()
    .use(logger())
    .use(http({ onError }).prepend(identity))
    .use(sql({ autoApply: true }))
    .use(usersMigrations)
    .use(articlesMigrations)
    .use(commentsMigrations)
    .use(bookmarksMigrations)
    .use(demoSeed)
    .provide(UsersRepository)
    .provide(ArticlesRepository)
    .provide(CommentsRepository)
    .provide(BookmarksRepository)
    .provide(UserService, { deps: [UsersRepository] })
    .provide(ArticleService, { deps: [ArticlesRepository] })
    .provide(CommentService, { deps: [CommentsRepository, ArticleService] })
    .provide(BookmarkService, { deps: [BookmarksRepository, ArticleService] })
    .use(staticFiles())
    .use(api({ prefix: '/api' }))
    .use(react({ securityHeaders: { contentSecurityPolicy } }));
