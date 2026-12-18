import { module } from '@putnami/application';
import { ArticleService } from 'articles';
import { BookmarkService } from './bookmark.service';
import { BookmarksRepository } from './bookmarks.repository';
import { bookmarksMigrations } from './bookmarks.table';

/** Article bookmarks. Requires the articles domain. */
export const bookmarksModule = () =>
  module('bookmarks')
    .require(ArticleService)
    .use(bookmarksMigrations)
    .provide(BookmarksRepository, { visibility: 'private' })
    .provide(BookmarkService, { deps: [BookmarksRepository, ArticleService], visibility: 'public' });
