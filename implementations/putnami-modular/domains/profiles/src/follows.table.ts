import { Column, DateIso, Int, Key, Table, sqlSourceInline } from '@putnami/database';

export const FollowsTable = Table('follows', {
  followerId: Key(Int),
  followingId: Key(Int),
  createdAt: Column(DateIso),
});

/** Follows reference user ids only: no foreign key into the identity domain's table. */
export const profilesMigrations = {
  name: 'profiles-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'profiles',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261218000100-create-follows',
          sql: `CREATE TABLE follows (
            follower_id INTEGER NOT NULL,
            following_id INTEGER NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (follower_id, following_id)
          );
          CREATE INDEX follows_following_idx ON follows (following_id);`,
          down: 'DROP TABLE follows;',
        },
      ],
    }),
  ],
};
