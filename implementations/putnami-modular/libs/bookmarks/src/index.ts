import { module } from '@putnami/application';
import { ArticleEvents, ArticleService } from 'articles';
import { BookmarkService } from './bookmarks.service';
import { BookmarkRepository, bookmarksMigrations } from './tables';

export type { Bookmark } from './bookmarks.service';
export { BookmarkService } from './bookmarks.service';

/** The bookmarks domain: private reading lists, over the articles domain's public services. */
export const bookmarksModule = module('bookmarks')
  .require(ArticleService)
  .require(ArticleEvents)
  .use(bookmarksMigrations)
  .provide(BookmarkRepository, { visibility: 'private' })
  .provide(BookmarkService, { deps: [BookmarkRepository, ArticleService, ArticleEvents], visibility: 'public' });
