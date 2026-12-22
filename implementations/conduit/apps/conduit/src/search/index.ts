import { module } from '@putnami/application';
import { ArticleService } from '../articles';
import { CommentService } from '../comments';
import { UserService } from '../identity';
import { SearchService } from './search.service';

export type { SearchQuery } from './search.service';
export { SearchService } from './search.service';

/** The search module. */
export const searchModule = () =>
  module('search')
    .require(UserService)
    .require(ArticleService)
    .require(CommentService)
    .provide(SearchService, { deps: [UserService, ArticleService, CommentService], visibility: 'public' });
