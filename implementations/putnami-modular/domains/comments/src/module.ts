import { module } from '@putnami/application';
import { ArticleService } from 'articles';
import { ProfileService } from 'profiles';
import { CommentService } from './comment.service';
import { CommentsRepository } from './comments.repository';
import { commentsMigrations } from './comments.table';

/** Comments on articles. Requires the articles and profiles domains. */
export const commentsModule = () =>
  module('comments')
    .require(ArticleService)
    .require(ProfileService)
    .use(commentsMigrations)
    .provide(CommentsRepository, { visibility: 'private' })
    .provide(CommentService, { deps: [CommentsRepository, ArticleService, ProfileService], visibility: 'public' });
