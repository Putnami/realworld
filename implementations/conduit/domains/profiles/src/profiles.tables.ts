import { Column, DateIso, Key, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** Who follows whom. */
export const FollowsTable = Table('follows', {
  followerId: Key(Uuid),
  followeeId: Key(Uuid),
  createdAt: Column(DateIso, { default: 'now()' }),
});

/** Who blocks whom. */
export const BlocksTable = Table('blocks', {
  blockerId: Key(Uuid),
  blockedId: Key(Uuid),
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
          name: '20261221000200-create-follows',
          sql: `CREATE TABLE follows (
            follower_id UUID NOT NULL,
            followee_id UUID NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (follower_id, followee_id)
          );
          CREATE INDEX follows_followee ON follows (followee_id);`,
          down: 'DROP TABLE follows;',
        },
        {
          name: '20261222000700-create-blocks',
          sql: `CREATE TABLE blocks (
            blocker_id UUID NOT NULL,
            blocked_id UUID NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (blocker_id, blocked_id)
          );`,
          down: 'DROP TABLE blocks;',
        },
        {
          name: '20261222000800-index-blocked',
          sql: 'CREATE INDEX blocks_blocked ON blocks (blocked_id);',
          down: 'DROP INDEX blocks_blocked;',
        },
      ],
    }),
  ],
};
