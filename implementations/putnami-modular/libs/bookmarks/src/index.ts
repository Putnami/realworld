import { module } from '@putnami/application';
import { Repository, repositoryToken } from '@putnami/database';
import { ArticleService } from 'articles';
import { BookmarkService } from './bookmark.service';
import { BookmarksTable, bookmarksMigrations } from './bookmarks.table';

export { type Bookmark, BookmarkService } from './bookmark.service';

/** The bookmarks domain: the bookmarks table and `BookmarkService`, its only public provider. */
export const bookmarksModule = module('bookmarks')
  .require(ArticleService)
  .use(bookmarksMigrations)
  .provide(repositoryToken(BookmarksTable), () => new Repository(BookmarksTable), { visibility: 'private' })
  .provide(BookmarkService, { deps: [ArticleService, repositoryToken(BookmarksTable)], visibility: 'public' });
