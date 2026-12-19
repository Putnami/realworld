import { module } from '@putnami/application';
import { Repository, repositoryToken } from '@putnami/database';
import { IdentityService } from 'identity';
import { ProfileService } from 'profiles';
import { ArticleRepository } from './article.repository';
import { ArticleService } from './article.service';
import { ArticleTagsTable, articlesMigrations, FavoritesTable } from './articles.table';

export {
  type Article,
  type ArticleDeletedListener,
  type ArticleInput,
  type ArticlePage,
  type ArticleRef,
  ArticleService,
  type ArticleSummary,
  type ListFilters,
} from './article.service';

/** The articles domain: articles, tags and favorites, with `ArticleService` its only public provider. */
export const articlesModule = module('articles')
  .require(IdentityService)
  .require(ProfileService)
  .use(articlesMigrations)
  .provide(ArticleRepository, () => new ArticleRepository(), { visibility: 'private' })
  .provide(repositoryToken(ArticleTagsTable), () => new Repository(ArticleTagsTable), { visibility: 'private' })
  .provide(repositoryToken(FavoritesTable), () => new Repository(FavoritesTable), { visibility: 'private' })
  .provide(ArticleService, {
    deps: [
      IdentityService,
      ProfileService,
      ArticleRepository,
      repositoryToken(ArticleTagsTable),
      repositoryToken(FavoritesTable),
    ],
    visibility: 'public',
  });
