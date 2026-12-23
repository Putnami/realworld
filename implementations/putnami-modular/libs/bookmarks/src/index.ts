import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { ArticleService } from 'articles';
import { BookmarkService } from './bookmark.service';
import { BookmarksTable, bookmarksMigrations } from './bookmarks.table';

export type { Bookmark } from './bookmark.service';
export { BookmarkService } from './bookmark.service';

/** The bookmarks domain: a user's private reading list, on top of the articles module's public service. */
export const bookmarksModule = module('bookmarks')
  .require(ArticleService)
  .use(bookmarksMigrations)
  .use(ownTables(BookmarksTable))
  .register(provideRepository(BookmarksTable, { visibility: 'private' }))
  .provide(BookmarkService, { deps: [repositoryToken(BookmarksTable), ArticleService] });
