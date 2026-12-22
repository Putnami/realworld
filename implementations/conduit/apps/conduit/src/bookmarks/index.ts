import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { ArticleService } from '../articles';
import { UserService } from '../identity';
import { BookmarkService } from './bookmark.service';
import { BookmarksTable, bookmarksMigrations } from './bookmarks.table';

export type { Bookmark } from './bookmark.service';
export { BookmarkService } from './bookmark.service';

/** The bookmarks module. */
export const bookmarksModule = () =>
  module('bookmarks')
    .require(UserService)
    .require(ArticleService)
    .use(ownTables(BookmarksTable))
    .use(bookmarksMigrations)
    .register(provideRepository(BookmarksTable, { visibility: 'private' }))
    .provide(BookmarkService, {
      deps: [UserService, ArticleService, repositoryToken(BookmarksTable)],
      visibility: 'public',
    });
