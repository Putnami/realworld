import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { IdentityService } from 'identity';
import { ProfileService } from 'profiles';
import { ArticleService } from './article.service';
import { ArticlesTable, FavoritesTable, articlesMigrations } from './articles.table';

export type {
  Article,
  ArticleDeletedListener,
  ArticleInput,
  ArticleList,
  ArticleSummary,
  ListFilters,
} from './article.service';
export { ArticleService } from './article.service';

/** The articles domain: articles, tags and favorites; ArticleService is public. */
export const articlesModule = module('articles')
  .require(IdentityService)
  .require(ProfileService)
  .use(ownTables(ArticlesTable, FavoritesTable))
  .use(articlesMigrations)
  .register(provideRepository(ArticlesTable, { visibility: 'private' }))
  .provide(ArticleService, {
    deps: [IdentityService, ProfileService, repositoryToken(ArticlesTable)],
    visibility: 'public',
  });
