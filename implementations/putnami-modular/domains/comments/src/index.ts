import { module } from '@putnami/application';
import { provideRepository, repositoryToken } from '@putnami/database';
import { ArticleService } from 'articles';
import { ProfileService } from 'profiles';
import { CommentService } from './comment.service';
import { CommentsTable, commentsMigrations } from './comments.table';

export type { Comment } from './comment.service';
export { CommentService } from './comment.service';

/** The comments module: its table stays private, CommentService is public. */
export const commentsModule = () =>
  module('comments')
    .require(ArticleService)
    .require(ProfileService)
    .use(commentsMigrations)
    .register(provideRepository(CommentsTable, { visibility: 'private' }))
    .provide(CommentService, {
      deps: [ArticleService, ProfileService, repositoryToken(CommentsTable)],
      visibility: 'public',
    });
