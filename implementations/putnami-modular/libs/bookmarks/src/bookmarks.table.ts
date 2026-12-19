import type { InferTable } from '@putnami/database';
import { DateIso, Column, Key, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** The private bookmarks of each user. Article and user ids come from the articles and identity domains. */
export const BookmarksTable = Table('bookmarks', {
  userId: Key(Uuid),
  articleId: Key(Uuid),
  createdAt: Column(DateIso),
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
          name: '20261219000500-create-bookmarks',
          sql: `CREATE TABLE bookmarks (
            user_id UUID NOT NULL,
            article_id UUID NOT NULL,
            created_at TIMESTAMPTZ NOT NULL,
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
