import type { InferTable } from '@putnami/database';
import { Column, DateIso, Key, sqlSourceInline, Table, Uuid } from '@putnami/database';

/**
 * A user's private bookmarks, owned by the bookmarks module. The ids come from
 * the identity and articles modules: no foreign key crosses the boundary, and the
 * articles module tells this one when an article goes.
 */
export const BookmarksTable = Table('bookmarks', {
  userId: Key(Uuid),
  articleId: Key(Uuid),
  createdAt: Column(DateIso, { default: 'now()' }),
});

export type BookmarkRow = InferTable<typeof BookmarksTable>;

export const bookmarksMigrations = {
  name: 'bookmarks-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'bookmarks',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20260101000500-create-bookmarks',
          sql: `CREATE TABLE bookmarks (
            user_id UUID NOT NULL,
            article_id UUID NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
            PRIMARY KEY (user_id, article_id)
          );
          CREATE INDEX bookmarks_user_created_idx ON bookmarks (user_id, created_at DESC);
          CREATE INDEX bookmarks_article_idx ON bookmarks (article_id);`,
          down: 'DROP TABLE bookmarks;',
        },
      ],
    }),
  ],
};
