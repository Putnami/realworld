import { module } from '@putnami/application';
import { ArticleService } from 'articles';
import { ProfileService } from 'profiles';
import { CommentRepository } from './comment.repository';
import { CommentService } from './comment.service';
import { commentsMigrations } from './comments.table';

export { type Comment, CommentService } from './comment.service';

/** The comments domain: the comments table and `CommentService`, its only public provider. */
export const commentsModule = module('comments')
  .require(ArticleService)
  .require(ProfileService)
  .use(commentsMigrations)
  .provide(CommentRepository, () => new CommentRepository(), { visibility: 'private' })
  .provide(CommentService, { deps: [ArticleService, ProfileService, CommentRepository], visibility: 'public' });
