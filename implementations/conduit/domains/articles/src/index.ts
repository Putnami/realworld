import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { UserService } from 'identity';
import { ProfileService } from 'profiles';
import { ArticleService } from './article.service';
import { ArticlesTable, ArticleTagsTable, articlesMigrations, FavoritesTable } from './articles.tables';

export type {
  Article,
  ArticleDeletedListener,
  ArticleExport,
  ArticleHeading,
  ArticleInput,
  ArticleListItem,
  ArticlePage,
  ArticleQuery,
  ArticleRef,
  ArticleSearch,
  ExportedArticle,
  FavoriteChange,
  FavoriteListener,
} from './article.service';
export { ArticleService } from './article.service';
export { type PageQuery, pageWindow } from './page-window';

/** The articles module. */
export const articlesModule = () =>
  module('articles')
    .require(UserService)
    .require(ProfileService)
    .use(ownTables(ArticlesTable, ArticleTagsTable, FavoritesTable))
    .use(articlesMigrations)
    .register(provideRepository(ArticlesTable, { visibility: 'private' }))
    .register(provideRepository(ArticleTagsTable, { visibility: 'private' }))
    .register(provideRepository(FavoritesTable, { visibility: 'private' }))
    .provide(ArticleService, {
      deps: [
        UserService,
        ProfileService,
        repositoryToken(ArticlesTable),
        repositoryToken(ArticleTagsTable),
        repositoryToken(FavoritesTable),
      ],
      visibility: 'public',
    });
