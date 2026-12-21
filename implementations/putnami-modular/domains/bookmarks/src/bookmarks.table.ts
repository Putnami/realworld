import { Column, DateIso, Key, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** Private bookmarks: owned by the bookmarks domain. User and article ids come from other domains, without a foreign key. */
export const BookmarksTable = Table('bookmarks', {
  userId: Key(Uuid),
  articleId: Key(Uuid),
  createdAt: Column(DateIso),
});

export const bookmarksMigrations = {
  name: 'bookmarks-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'bookmarks',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261221000500-create-bookmarks',
          sql: `CREATE TABLE bookmarks (
            user_id UUID NOT NULL,
            article_id UUID NOT NULL,
            created_at TIMESTAMPTZ NOT NULL,
            PRIMARY KEY (user_id, article_id)
          );
          CREATE INDEX bookmarks_article ON bookmarks (article_id);
          CREATE INDEX bookmarks_user_created ON bookmarks (user_id, created_at DESC);`,
          down: 'DROP TABLE bookmarks;',
        },
      ],
    }),
  ],
};
