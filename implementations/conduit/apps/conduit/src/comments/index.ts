import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { ArticleService } from '../articles';
import { BlockService } from '../blocks';
import { ProfileService } from '../profiles';
import { CommentService } from './comment.service';
import { CommentsTable, commentsMigrations } from './comments.table';

export type { Comment, CommentAddedListener, CommentDeletedListener, CommentExport } from './comment.service';
export { CommentService } from './comment.service';

/** The comments module. */
export const commentsModule = () =>
  module('comments')
    .require(ArticleService)
    .require(ProfileService)
    .require(BlockService)
    .use(ownTables(CommentsTable))
    .use(commentsMigrations)
    .register(provideRepository(CommentsTable, { visibility: 'private' }))
    .provide(CommentService, {
      deps: [ArticleService, ProfileService, BlockService, repositoryToken(CommentsTable)],
      visibility: 'public',
    });
