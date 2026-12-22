import { Repository } from '@putnami/database';
import type { Profile } from '../lib/types';
import { type UserRow, UsersTable } from './users.table';

/** Reads and writes users and who follows whom. */
export class UserRepository extends Repository<typeof UsersTable> {
  constructor() {
    super(UsersTable);
  }

  byEmail(email: string): Promise<UserRow | undefined> {
    return this.findOne({ email });
  }

  byUsername(username: string): Promise<UserRow | undefined> {
    return this.findOne({ username });
  }

  async isFollowing(followerId: string | undefined, followeeId: string): Promise<boolean> {
    if (!followerId) return false;
    const rows = await this.sql<{ one: number }[]>`
      SELECT 1 AS one FROM follows WHERE follower_id = ${followerId} AND followee_id = ${followeeId}`;
    return rows.length > 0;
  }

  async follow(followerId: string, followeeId: string): Promise<void> {
    await this.sql`
      INSERT INTO follows (follower_id, followee_id) VALUES (${followerId}, ${followeeId})
      ON CONFLICT DO NOTHING`;
  }

  async unfollow(followerId: string, followeeId: string): Promise<void> {
    await this.sql`DELETE FROM follows WHERE follower_id = ${followerId} AND followee_id = ${followeeId}`;
  }

  async profileOf(user: UserRow, viewerId?: string): Promise<Profile> {
    return {
      username: user.username,
      bio: user.bio ?? null,
      image: user.image ?? null,
      following: await this.isFollowing(viewerId, user.id),
    };
  }
}
