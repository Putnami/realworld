import { Column, DateIso, Key, Repository, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** Who follows whom, owned by the profiles domain. User ids come from the identity domain. */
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
          name: '20261217000100-create-follows',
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

/** The repository of the follows table, private to the profiles module. */
export class FollowRepository extends Repository<typeof FollowsTable> {
  constructor() {
    super(FollowsTable);
  }

  async follow(followerId: string, followeeId: string): Promise<void> {
    await this.sql`INSERT INTO follows (follower_id, followee_id) VALUES (${followerId}, ${followeeId})
      ON CONFLICT DO NOTHING`;
  }

  async unfollow(followerId: string, followeeId: string): Promise<void> {
    await this.sql`DELETE FROM follows WHERE follower_id = ${followerId} AND followee_id = ${followeeId}`;
  }

  /** Among `followeeIds`, the ones `followerId` follows. */
  async followedAmong(followerId: string, followeeIds: string[]): Promise<Set<string>> {
    if (followeeIds.length === 0) return new Set();
    const conn = await this.conn('read');
    const rows = await conn<{ followeeId: string }[]>`
      SELECT followee_id FROM follows WHERE follower_id = ${followerId} AND followee_id IN ${conn(followeeIds)}`;
    return new Set(rows.map((row) => row.followeeId));
  }

  async followeesOf(followerId: string): Promise<string[]> {
    const conn = await this.conn('read');
    const rows = await conn<
      { followeeId: string }[]
    >`SELECT followee_id FROM follows WHERE follower_id = ${followerId}`;
    return rows.map((row) => row.followeeId);
  }
}
