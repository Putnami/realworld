import { api, application, http, logger, staticFiles } from '@putnami/application';
import { provideRepository, repositoryToken, sql } from '@putnami/database';
import { react } from '@putnami/web';
import { ArticleService, ArticlesTable, articlesMigrations, FavoritesTable } from './articles';
import { identity } from './auth';
import { CommentService, CommentsTable, commentsMigrations } from './comments';
import { errorResponse } from './lib';
import { seedMigrations } from './seed';
import { FollowsTable, UserService, UsersTable, usersMigrations } from './users';

/** The theme's icons and fonts come from two CDNs; avatars may be any HTTPS image. */
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://fonts.googleapis.com",
  "font-src 'self' https://cdnjs.cloudflare.com https://fonts.gstatic.com",
  "img-src 'self' data: https:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

export const app = () =>
  application()
    .use(logger())
    .use(http({ onError: errorResponse }).prepend(identity()))
    .use(sql({ autoApply: true }))
    .use(usersMigrations)
    .use(articlesMigrations)
    .use(commentsMigrations)
    .use(seedMigrations)
    .register(provideRepository(UsersTable))
    .register(provideRepository(FollowsTable))
    .register(provideRepository(ArticlesTable))
    .register(provideRepository(FavoritesTable))
    .register(provideRepository(CommentsTable))
    .provide(UserService, { deps: [repositoryToken(UsersTable), repositoryToken(FollowsTable)] })
    .provide(ArticleService, { deps: [repositoryToken(ArticlesTable), repositoryToken(FavoritesTable)] })
    .provide(CommentService, { deps: [repositoryToken(CommentsTable), repositoryToken(ArticlesTable)] })
    .use(staticFiles())
    .use(api({ prefix: '/api' }))
    .use(react({ securityHeaders: { contentSecurityPolicy } }));
