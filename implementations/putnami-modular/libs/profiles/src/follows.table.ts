import type { InferTable } from '@putnami/database';
import { Column, DateIso, Key, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** Who follows whom, owned by the profiles domain. User ids come from the identity domain. */
export const FollowsTable = Table('follows', {
  followerId: Key(Uuid),
  followeeId: Key(Uuid),
  createdAt: Column(DateIso, { default: 'now()' }),
});

export type FollowRow = InferTable<typeof FollowsTable>;

export const profilesMigrations = {
  name: 'profiles-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'profiles',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261219000200-create-follows',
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
