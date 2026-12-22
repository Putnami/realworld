import { Application, type Module, module, type Plugin } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { ArticleService } from 'articles';
import { BookmarkService } from './bookmark.service';
import { BookmarksTable, bookmarksMigrations } from './bookmarks.table';

export type { Bookmark } from './bookmark.service';
export { BookmarkService } from './bookmark.service';

/** Resolves BookmarkService at start, so that it forgets deleted articles from the first request on. */
class BookmarksSubscription implements Plugin {
  readonly name = 'bookmarks-subscription';

  async start(owner: Module): Promise<void> {
    const root = owner.getRoot();
    if (root instanceof Application) root.context.get(BookmarkService);
  }
}

/** The bookmarks domain: the bookmarks table is private, BookmarkService is public. */
export const bookmarksModule = module('bookmarks')
  .require(ArticleService)
  .use(ownTables(BookmarksTable))
  .use(bookmarksMigrations)
  .use(new BookmarksSubscription())
  .register(provideRepository(BookmarksTable, { visibility: 'private' }))
  .provide(BookmarkService, { deps: [ArticleService, repositoryToken(BookmarksTable)], visibility: 'public' });
