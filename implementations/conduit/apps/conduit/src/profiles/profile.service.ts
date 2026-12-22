import type { Repository } from '@putnami/database';
import type { BlockService } from '../blocks';
import { conduitError, type User, type UserService } from '../identity';
import { atomically } from '../lib/transaction';
import type { FollowsTable } from './follows.table';

/** A profile as the RealWorld API shows it. */
export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

/** Called with the ids of a follower and of the user they follow or no longer follow. */
export type FollowListener = (followerId: string, followeeId: string) => Promise<void>;

/** Profiles seen by a viewer, and follows. */
export class ProfileService {
  private readonly followListeners: FollowListener[] = [];
  private readonly unfollowListeners: FollowListener[] = [];

  constructor(
    private readonly users: UserService,
    private readonly blocks: BlockService,
    private readonly follows: Repository<typeof FollowsTable>,
  ) {
    blocks.onBlock(async (blockerId, blockedId) => {
      await this.endFollow(blockerId, blockedId);
      await this.endFollow(blockedId, blockerId);
    });
    users.onDelete((userId) => this.dropUser(userId));
  }

  /** Subscribes to new follows. */
  onFollow(listener: FollowListener): void {
    this.followListeners.push(listener);
  }

  /** Subscribes to unfollows; a deleted user drops their follows and their followers without a call. */
  onUnfollow(listener: FollowListener): void {
    this.unfollowListeners.push(listener);
  }

  /** The profile of a username, seen by the viewer; 404 when the user does not exist. */
  async profile(username: string, viewerId?: string): Promise<Profile> {
    const user = await this.userNamed(username);
    return this.toProfile(user, viewerId ? await this.isFollowing(viewerId, user.id) : false);
  }

  /** Follows a user; 403 when they block the viewer. */
  async follow(viewerId: string, username: string): Promise<Profile> {
    const user = await this.userNamed(username);
    if (await this.blocks.isBlocking(user.id, viewerId)) throw conduitError(403, 'profile', 'forbidden');
    if (user.id !== viewerId && !(await this.isFollowing(viewerId, user.id))) {
      await atomically(async () => {
        await this.follows.save({ followerId: viewerId, followeeId: user.id });
        for (const listener of this.followListeners) await listener(viewerId, user.id);
      });
    }
    return this.toProfile(user, user.id !== viewerId);
  }

  async unfollow(viewerId: string, username: string): Promise<Profile> {
    const user = await this.userNamed(username);
    await this.endFollow(viewerId, user.id);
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

  /** The usernames of all the users this user follows, the oldest follow first. */
  async exportOf(userId: string): Promise<string[]> {
    const conn = await this.follows.conn('read');
    const rows = await conn<{ followeeId: string }[]>`
      SELECT followee_id FROM follows WHERE follower_id = ${userId} ORDER BY created_at, followee_id
    `;
    const users = await this.users.byIds(rows.map((row) => row.followeeId));
    const names = new Map(users.map((user) => [user.id, user.username]));
    return rows.map((row) => names.get(row.followeeId) ?? 'unknown');
  }

  /** The id of a username, or undefined. */
  async idOf(username: string): Promise<string | undefined> {
    return (await this.users.byUsername(username))?.id;
  }

  private async dropUser(userId: string): Promise<void> {
    const conn = await this.follows.conn();
    await conn`DELETE FROM follows WHERE follower_id = ${userId} OR followee_id = ${userId}`;
  }

  private async endFollow(followerId: string, followeeId: string): Promise<void> {
    await atomically(async () => {
      await this.follows.delete({ followerId, followeeId });
      for (const listener of this.unfollowListeners) await listener(followerId, followeeId);
    });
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
