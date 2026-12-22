import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { ArticleService } from 'articles';
import { UserService } from 'identity';
import { ProfileService } from 'profiles';
import { CommentService } from './comment.service';
import { CommentsTable, commentsMigrations } from './comments.table';

export type {
  Comment,
  CommentAdded,
  CommentAddedListener,
  CommentDeletedListener,
  ExportedComment,
} from './comment.service';
export { CommentService } from './comment.service';

/** The comments module. */
export const commentsModule = () =>
  module('comments')
    .require(UserService)
    .require(ArticleService)
    .require(ProfileService)
    .use(ownTables(CommentsTable))
    .use(commentsMigrations)
    .register(provideRepository(CommentsTable, { visibility: 'private' }))
    .provide(CommentService, {
      deps: [UserService, ArticleService, ProfileService, repositoryToken(CommentsTable)],
      visibility: 'public',
    });
