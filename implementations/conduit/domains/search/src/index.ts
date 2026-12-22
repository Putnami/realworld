import { module } from '@putnami/application';
import { ArticleService } from 'articles';
import { CommentService } from 'comments';
import { SearchService } from './search.service';

export type { SearchQuery } from './search.service';
export { SearchService } from './search.service';

/** The search module: it has no table, and asks the services of the domains it searches. */
export const searchModule = () =>
  module('search')
    .require(ArticleService)
    .require(CommentService)
    .provide(SearchService, { deps: [ArticleService, CommentService], visibility: 'public' });
