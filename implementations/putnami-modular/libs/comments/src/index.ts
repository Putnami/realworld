import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { ArticleService } from 'articles';
import { ProfileService } from 'profiles';
import { CommentService } from './comment.service';
import { CommentsTable, commentsMigrations } from './comments.table';

export type { Comment } from './comment.service';
export { CommentService } from './comment.service';

/** The comments domain. */
export const commentsModule = module('comments')
  .require(ArticleService)
  .require(ProfileService)
  .use(commentsMigrations)
  .use(ownTables(CommentsTable))
  .register(provideRepository(CommentsTable, { visibility: 'private' }))
  .provide(CommentService, { deps: [repositoryToken(CommentsTable), ArticleService, ProfileService] });
