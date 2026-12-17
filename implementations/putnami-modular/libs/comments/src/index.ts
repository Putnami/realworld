import { module } from '@putnami/application';
import { ArticleEvents, ArticleService } from 'articles';
import { ProfileService } from 'profiles';
import { CommentService } from './comments.service';
import { CommentRepository, commentsMigrations } from './tables';

export type { Comment } from './comments.service';
export { CommentService } from './comments.service';

/**
 * The comments domain. It reaches articles through `ArticleService` and
 * `ArticleEvents`, and authors through `ProfileService`.
 */
export const commentsModule = module('comments')
  .require(ArticleService)
  .require(ArticleEvents)
  .require(ProfileService)
  .use(commentsMigrations)
  .provide(CommentRepository, { visibility: 'private' })
  .provide(CommentService, {
    deps: [CommentRepository, ArticleService, ProfileService, ArticleEvents],
    visibility: 'public',
  });
