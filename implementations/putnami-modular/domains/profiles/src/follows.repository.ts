import { Repository } from '@putnami/database';
import { FollowsTable } from './follows.table';

export class FollowsRepository extends Repository<typeof FollowsTable> {
  constructor() {
    super(FollowsTable);
  }

  async follow(followerId: number, followingId: number): Promise<void> {
    await this
      .sql`INSERT INTO follows (follower_id, following_id) VALUES (${followerId}, ${followingId}) ON CONFLICT DO NOTHING`;
  }

  async unfollow(followerId: number, followingId: number): Promise<void> {
    await this.sql`DELETE FROM follows WHERE follower_id = ${followerId} AND following_id = ${followingId}`;
  }

  /** The subset of `candidates` that `followerId` follows. */
  async followedAmong(followerId: number, candidates: number[]): Promise<Set<number>> {
    if (candidates.length === 0) return new Set();
    const conn = await this.conn('read');
    const rows = await conn<{ followingId: number }[]>`
      SELECT following_id FROM follows WHERE follower_id = ${followerId} AND following_id IN ${conn(candidates)}`;
    return new Set(rows.map((row) => row.followingId));
  }

  async followedBy(followerId: number): Promise<number[]> {
    const conn = await this.conn('read');
    const rows = await conn<
      { followingId: number }[]
    >`SELECT following_id FROM follows WHERE follower_id = ${followerId}`;
    return rows.map((row) => row.followingId);
  }
}
