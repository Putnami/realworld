import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { ProfileService } from 'profiles';
import { ArticleService } from './article.service';
import { ArticlesTable, ArticleTagsTable, articlesMigrations, FavoritesTable } from './articles.table';

export type {
  Article,
  ArticleDeletionListener,
  ArticleFilters,
  ArticleInput,
  ArticleList,
  ArticleSummary,
} from './article.service';
export { ArticleService } from './article.service';

/** The articles domain: articles, tags, favorites and the feed. */
export const articlesModule = module('articles')
  .require(ProfileService)
  .use(articlesMigrations)
  .use(ownTables(ArticlesTable, ArticleTagsTable, FavoritesTable))
  .register(provideRepository(ArticlesTable, { visibility: 'private' }))
  .register(provideRepository(ArticleTagsTable, { visibility: 'private' }))
  .register(provideRepository(FavoritesTable, { visibility: 'private' }))
  .provide(ArticleService, {
    deps: [
      repositoryToken(ArticlesTable),
      repositoryToken(ArticleTagsTable),
      repositoryToken(FavoritesTable),
      ProfileService,
    ],
  });
