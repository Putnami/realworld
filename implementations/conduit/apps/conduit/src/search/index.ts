import { module } from '@putnami/application';
import { ArticleService } from '../articles';
import { CommentService } from '../comments';
import { UserService } from '../identity';
import { SearchService } from './search.service';

export type { SearchQuery, SearchSort } from './search.service';
export { isSearchSort, SearchService } from './search.service';

/** The search module: it has no table and reads the articles through the services of their domains. */
export const searchModule = () =>
  module('search')
    .require(ArticleService)
    .require(CommentService)
    .require(UserService)
    .provide(SearchService, { deps: [ArticleService, CommentService, UserService], visibility: 'public' });
