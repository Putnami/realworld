import type { Repository } from '@putnami/database';
import type { BlockService } from '../blocks';
import { conduitError, type User, type UserService } from '../identity';
import { inTransaction } from '../lib/transaction';
import type { FollowsTable } from './follows.table';

/** A profile as the RealWorld API shows it. */
export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

/** A user who follows another, or no longer does. */
export interface FollowChange {
  followerId: string;
  followeeId: string;
  following: boolean;
}

/** Called with each change of a follow, in its transaction. */
export type FollowListener = (change: FollowChange) => Promise<void>;

/** Profiles seen by a viewer, and follows. */
export class ProfileService {
  private readonly followListeners: FollowListener[] = [];

  constructor(
    private readonly users: UserService,
    private readonly blocks: BlockService,
    private readonly follows: Repository<typeof FollowsTable>,
  ) {
    users.onDelete((userId) => this.dropUser(userId));
    blocks.onBlock(async ({ blockerId, blockedId }) => {
      await this.endFollow(blockerId, blockedId);
      await this.endFollow(blockedId, blockerId);
    });
  }

  /** Subscribes to new and removed follows. */
  onFollowChange(listener: FollowListener): void {
    this.followListeners.push(listener);
  }

  /** The profile of a username, seen by the viewer; 404 when the user does not exist. */
  async profile(username: string, viewerId?: string): Promise<Profile> {
    const user = await this.userNamed(username);
    return this.toProfile(user, viewerId ? await this.isFollowing(viewerId, user.id) : false);
  }

  /** Follows a user; 403 when that user blocked the viewer. */
  async follow(viewerId: string, username: string): Promise<Profile> {
    const user = await this.userNamed(username);
    if (user.id !== viewerId) {
      await inTransaction(async () => {
        await this.users.hold(viewerId, user.id);
        await this.blocks.lockPair(viewerId, user.id);
        if (await this.blocks.hasBlocked(user.id, viewerId)) throw conduitError(403, 'profile', 'forbidden');
        const conn = await this.follows.conn();
        const added = await conn`
          INSERT INTO follows (follower_id, followee_id) VALUES (${viewerId}, ${user.id})
          ON CONFLICT DO NOTHING RETURNING followee_id
        `;
        if (added.length > 0) await this.followChanged(viewerId, user.id, true);
      });
    }
    return this.toProfile(user, user.id !== viewerId);
  }

  async unfollow(viewerId: string, username: string): Promise<Profile> {
    const user = await this.userNamed(username);
    await inTransaction(() => this.endFollow(viewerId, user.id));
    return this.toProfile(user, false);
  }

  /** The profiles of these users, seen by the viewer, by user id. */
  async profilesOf(userIds: readonly string[], viewerId?: string): Promise<Map<string, Profile>> {
    const users = await this.users.byIds(userIds);
    const followed = new Set<string>();
    if (viewerId && users.length > 0) {
      const rows = await this.follows.find({ followerId: viewerId, followeeId: { in: users.map((u) => u.id) } });
      for (const row of rows) followed.add(row.followeeId);
    }
    return new Map(users.map((u) => [u.id, this.toProfile(u, followed.has(u.id))]));
  }

  /** The ids of the users the viewer follows. */
  async followedIds(viewerId: string): Promise<string[]> {
    const rows = await this.follows.find({ followerId: viewerId });
    return rows.map((row) => row.followeeId);
  }

  /** The usernames of all the users this one follows, oldest follow first. */
  async followedUsernames(userId: string): Promise<string[]> {
    const conn = await this.follows.conn('read');
    const rows = await conn<{ followeeId: string }[]>`
      SELECT followee_id FROM follows WHERE follower_id = ${userId} ORDER BY created_at, followee_id
    `;
    const names = await this.users.usernamesOf(rows.map((row) => row.followeeId));
    return rows.flatMap((row) => names.get(row.followeeId) ?? []);
  }

  /** The id of a username, or undefined. */
  async idOf(username: string): Promise<string | undefined> {
    return (await this.users.byUsername(username))?.id;
  }

  /** Removes a follow, if there is one, within the transaction of the caller. */
  private async endFollow(followerId: string, followeeId: string): Promise<void> {
    const { success } = await this.follows.delete({ followerId, followeeId });
    if (success) await this.followChanged(followerId, followeeId, false);
  }

  /** Removes the follows of a deleted user, and those of their followers. */
  private async dropUser(userId: string): Promise<void> {
    const conn = await this.follows.conn();
    await conn`DELETE FROM follows WHERE follower_id = ${userId} OR followee_id = ${userId}`;
  }

  private async followChanged(followerId: string, followeeId: string, following: boolean): Promise<void> {
    for (const listener of this.followListeners) await listener({ followerId, followeeId, following });
  }

  private async isFollowing(followerId: string, followeeId: string): Promise<boolean> {
    return this.follows.exists({ followerId, followeeId });
  }

  private async userNamed(username: string): Promise<User> {
    const user = await this.users.byUsername(username);
    if (!user) throw conduitError(404, 'profile', 'not found');
    return user;
  }

  private toProfile(user: User, following: boolean): Profile {
    return { username: user.username, bio: user.bio, image: user.image, following };
  }
}
