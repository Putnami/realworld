import {
  api,
  application,
  authenticate,
  hmacJwtStrategy,
  http,
  isHttpException,
  json,
  logger,
  staticFiles,
  UnauthorizedException,
} from '@putnami/application';
import { provideRepository, repositoryToken, sql } from '@putnami/database';
import { react } from '@putnami/web';
import { AccountService } from './account';
import { ArticleService } from './articles';
import { ArticlesTable, ArticleTagsTable, articlesMigrations, FavoritesTable } from './articles/articles.tables';
import { BlockService } from './blocks';
import { BlocksTable, blocksMigrations } from './blocks/blocks.table';
import { BookmarkService } from './bookmarks';
import { BookmarksTable, bookmarksMigrations } from './bookmarks/bookmarks.table';
import { CommentService } from './comments';
import { CommentsTable, commentsMigrations } from './comments/comments.table';
import { existingUser, jwtSecret, SESSION_COOKIE, UserService } from './identity';
import { identityMigrations, UsersTable } from './identity/users.table';
import { NotificationService } from './notifications';
import { NotificationsTable, notificationsMigrations } from './notifications/notifications.table';
import { ProfileService } from './profiles';
import { FollowsTable, profilesMigrations } from './profiles/follows.table';
import { SearchService } from './search';
import { DemoSeedPlugin } from './seed';

/** The default policy, opened to the theme's fonts and icons and to avatars on any https host. */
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

/** The framework's refusals of an input, `query.limit must be an integer`, as RealWorld errors by field. */
function inputErrors(refusals: readonly { field: string; message: string }[]): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const { field, message } of refusals) {
    const name = field.replace(/^(query|params|body)\./, '');
    const text = message.startsWith(`${field} `) ? message.slice(field.length + 1) : message;
    errors[name] = [...(errors[name] ?? []), text];
  }
  return errors;
}

/** Answers every API refusal in the RealWorld error format. */
function onError(error: unknown) {
  if (error instanceof UnauthorizedException) return json({ errors: { token: ['is missing'] } }, { status: 401 });
  if (isHttpException(error)) {
    const body = error.getResponse();
    if (typeof body === 'object' && body !== null && 'errors' in body) {
      if (Array.isArray(body.errors)) return json({ errors: inputErrors(body.errors) }, { status: error.getStatus() });
      return json(body, { status: error.getStatus() });
    }
  }
  return undefined;
}

/**
 * Serves the RealWorld API under /api and the server-rendered frontend. The API reads
 * `Authorization: Token <jwt>`; the pages read the same token from the httpOnly session cookie.
 */
export const app = () =>
  application()
    .use(logger())
    .use(
      http({ onError }).prepend(
        authenticate({
          anyOf: [
            existingUser(hmacJwtStrategy({ secret: jwtSecret(), scheme: 'Token', cookie: SESSION_COOKIE })),
            existingUser(hmacJwtStrategy({ secret: jwtSecret() })),
          ],
        }),
      ),
    )
    .use(sql({ autoApply: true }))
    .use(identityMigrations)
    .register(provideRepository(UsersTable))
    .provide(UserService, { deps: [repositoryToken(UsersTable)] })
    .use(blocksMigrations)
    .register(provideRepository(BlocksTable))
    .provide(BlockService, { deps: [UserService, repositoryToken(BlocksTable)] })
    .use(profilesMigrations)
    .register(provideRepository(FollowsTable))
    .provide(ProfileService, { deps: [UserService, BlockService, repositoryToken(FollowsTable)] })
    .use(articlesMigrations)
    .register(provideRepository(ArticlesTable))
    .register(provideRepository(ArticleTagsTable))
    .register(provideRepository(FavoritesTable))
    .provide(ArticleService, {
      deps: [
        UserService,
        ProfileService,
        BlockService,
        repositoryToken(ArticlesTable),
        repositoryToken(ArticleTagsTable),
        repositoryToken(FavoritesTable),
      ],
    })
    .use(commentsMigrations)
    .register(provideRepository(CommentsTable))
    .provide(CommentService, {
      deps: [UserService, ArticleService, ProfileService, BlockService, repositoryToken(CommentsTable)],
    })
    .use(bookmarksMigrations)
    .register(provideRepository(BookmarksTable))
    .provide(BookmarkService, { deps: [UserService, ArticleService, repositoryToken(BookmarksTable)] })
    .provide(SearchService, { deps: [UserService, ArticleService, CommentService] })
    .use(notificationsMigrations)
    .register(provideRepository(NotificationsTable))
    .provide(NotificationService, {
      deps: [
        UserService,
        ArticleService,
        CommentService,
        ProfileService,
        BlockService,
        repositoryToken(NotificationsTable),
      ],
    })
    .provide(AccountService, {
      deps: [
        UserService,
        ArticleService,
        CommentService,
        BookmarkService,
        ProfileService,
        BlockService,
        NotificationService,
      ],
    })
    .use(api({ prefix: '/api' }))
    .use(staticFiles())
    .use(new DemoSeedPlugin())
    .use(react({ securityHeaders: { contentSecurityPolicy } }));
