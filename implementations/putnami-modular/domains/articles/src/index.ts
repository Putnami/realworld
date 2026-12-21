import { module } from '@putnami/application';
import { provideRepository, repositoryToken } from '@putnami/database';
import { ProfileService } from 'profiles';
import { ArticleService } from './article.service';
import { ArticlesTable, ArticleTagsTable, articlesMigrations, FavoritesTable } from './articles.tables';

export type {
  Article,
  ArticleDeletedListener,
  ArticleInput,
  ArticleListItem,
  ArticlePage,
  ArticleQuery,
  ArticleRef,
} from './article.service';
export { ArticleService } from './article.service';

/** The articles module: its three tables stay private, ArticleService is public. */
export const articlesModule = () =>
  module('articles')
    .require(ProfileService)
    .use(articlesMigrations)
    .register(provideRepository(ArticlesTable, { visibility: 'private' }))
    .register(provideRepository(ArticleTagsTable, { visibility: 'private' }))
    .register(provideRepository(FavoritesTable, { visibility: 'private' }))
    .provide(ArticleService, {
      deps: [
        ProfileService,
        repositoryToken(ArticlesTable),
        repositoryToken(ArticleTagsTable),
        repositoryToken(FavoritesTable),
      ],
      visibility: 'public',
    });
