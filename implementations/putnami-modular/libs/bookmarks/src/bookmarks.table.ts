import { Column, DateIso, Key, Table, Uuid, sqlSourceInline } from '@putnami/database';

/** A user's private bookmarks; articles and users are referenced by id only. */
export const BookmarksTable = Table('bookmarks', {
  userId: Key(Uuid),
  articleId: Key(Uuid),
  createdAt: Column(DateIso, { default: 'now()' }),
});

export const bookmarksMigrations = {
  name: 'bookmarks-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'bookmarks',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261222000500-bookmarks-create-bookmarks',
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
