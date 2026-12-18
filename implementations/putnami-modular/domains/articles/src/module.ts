import { module } from '@putnami/application';
import { ProfileService } from 'profiles';
import { ArticleService } from './article.service';
import { ArticlesRepository } from './articles.repository';
import { articlesMigrations } from './articles.table';

/** Articles, tags, favorites and the feed. Requires the profiles domain. */
export const articlesModule = () =>
  module('articles')
    .require(ProfileService)
    .use(articlesMigrations)
    .provide(ArticlesRepository, { visibility: 'private' })
    .provide(ArticleService, { deps: [ArticlesRepository, ProfileService], visibility: 'public' });
