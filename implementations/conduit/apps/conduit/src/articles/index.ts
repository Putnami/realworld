import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { BlockService } from '../blocks';
import { UserService } from '../identity';
import { ProfileService } from '../profiles';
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
  ArticleSearch,
  FavoriteChange,
  FavoriteListener,
  OwnArticle,
} from './article.service';
export { ArticleService } from './article.service';

/** The articles module. */
export const articlesModule = () =>
  module('articles')
    .require(UserService)
    .require(ProfileService)
    .require(BlockService)
    .use(ownTables(ArticlesTable, ArticleTagsTable, FavoritesTable))
    .use(articlesMigrations)
    .register(provideRepository(ArticlesTable, { visibility: 'private' }))
    .register(provideRepository(ArticleTagsTable, { visibility: 'private' }))
    .register(provideRepository(FavoritesTable, { visibility: 'private' }))
    .provide(ArticleService, {
      deps: [
        UserService,
        ProfileService,
        BlockService,
        repositoryToken(ArticlesTable),
        repositoryToken(ArticleTagsTable),
        repositoryToken(FavoritesTable),
      ],
      visibility: 'public',
    });
