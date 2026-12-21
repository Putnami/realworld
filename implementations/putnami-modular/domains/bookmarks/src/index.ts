import { module } from '@putnami/application';
import { provideRepository, repositoryToken } from '@putnami/database';
import { ArticleService } from 'articles';
import { BookmarkService } from './bookmark.service';
import { BookmarksTable, bookmarksMigrations } from './bookmarks.table';

export type { Bookmark } from './bookmark.service';
export { BookmarkService } from './bookmark.service';

/** The bookmarks module: its table stays private, BookmarkService is public. */
export const bookmarksModule = () =>
  module('bookmarks')
    .require(ArticleService)
    .use(bookmarksMigrations)
    .register(provideRepository(BookmarksTable, { visibility: 'private' }))
    .provide(BookmarkService, { deps: [ArticleService, repositoryToken(BookmarksTable)], visibility: 'public' });
