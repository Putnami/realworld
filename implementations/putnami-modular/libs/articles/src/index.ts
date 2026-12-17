import { module } from '@putnami/application';
import { ProfileService } from 'profiles';
import { ArticleService } from './articles.service';
import { ArticleEvents } from './events';
import { ArticleRepository, articlesMigrations } from './tables';

export type { Article, ArticleFilters, ArticleInput, ArticlePage } from './articles.service';
export { ArticleService } from './articles.service';
export type { ArticleDeletedListener } from './events';
export { ArticleEvents } from './events';

/**
 * The articles domain: articles, tags, favorites and the feed. Authors are
 * profiles, read through the profiles domain's `ProfileService`.
 */
export const articlesModule = module('articles')
  .require(ProfileService)
  .use(articlesMigrations)
  .provide(ArticleRepository, { visibility: 'private' })
  .provide(ArticleEvents, { visibility: 'public' })
  .provide(ArticleService, { deps: [ArticleRepository, ProfileService, ArticleEvents], visibility: 'public' });
