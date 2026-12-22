import { Column, DateIso, Key, Table, Uuid, sqlSourceInline } from '@putnami/database';

/** Who follows whom: users are referenced by id only, the users table belongs to identity. */
export const FollowsTable = Table('follows', {
  followerId: Key(Uuid),
  followeeId: Key(Uuid),
  createdAt: Column(DateIso, { default: 'now()' }),
});

export const profilesMigrations = {
  name: 'profiles-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'profiles',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261222000200-profiles-create-follows',
          sql: `CREATE TABLE follows (
            follower_id UUID NOT NULL,
            followee_id UUID NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (follower_id, followee_id)
          );
          CREATE INDEX follows_followee_idx ON follows (followee_id);`,
          down: 'DROP TABLE follows;',
        },
      ],
    }),
  ],
};
