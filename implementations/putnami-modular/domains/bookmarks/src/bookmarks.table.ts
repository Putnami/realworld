import { Column, DateIso, Int, Key, Table, sqlSourceInline } from '@putnami/database';

export const BookmarksTable = Table('bookmarks', {
  id: Key(Int),
  userId: Column(Int),
  articleId: Column(Int),
  createdAt: Column(DateIso),
});

/** `user_id` and `article_id` belong to other domains: no foreign key across them. */
export const bookmarksMigrations = {
  name: 'bookmarks-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'bookmarks',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261218000400-create-bookmarks',
          sql: `CREATE TABLE bookmarks (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL,
            article_id INTEGER NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
            UNIQUE (user_id, article_id)
          );
          CREATE INDEX bookmarks_user_idx ON bookmarks (user_id, created_at DESC, id DESC);
          CREATE INDEX bookmarks_article_idx ON bookmarks (article_id);`,
          down: 'DROP TABLE bookmarks;',
        },
      ],
    }),
  ],
};
