import type { Repository } from '@putnami/database';
import { atomically, conduitError, type User, type UserService } from 'identity';
import type { BlocksTable, FollowsTable } from './profiles.tables';

/** A profile as the RealWorld API shows it. */
export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

/** A user someone blocked, and since when. */
export interface Block {
  username: string;
  createdAt: string;
}

export interface BlockList {
  blocks: Block[];
  blocksCount: number;
}

/** A user followed another (`following`), or stopped following them. */
export interface FollowChange {
  followerId: string;
  followeeId: string;
  following: boolean;
}

/** Called with each follow added or removed, in the transaction that writes it. */
export type FollowListener = (change: FollowChange) => Promise<void>;

function toBlock(user: User, createdAt: string): Block {
  return { username: user.username, createdAt: new Date(createdAt).toISOString() };
}

/** Profiles seen by a viewer, follows and blocks. */
export class ProfileService {
  private readonly followListeners: FollowListener[] = [];

  constructor(
    private readonly users: UserService,
    private readonly follows: Repository<typeof FollowsTable>,
    private readonly blocks: Repository<typeof BlocksTable>,
  ) {}

  /** Subscribes to the follows added and removed. */
  onFollow(listener: FollowListener): void {
    this.followListeners.push(listener);
  }

  /** The profile of a username, seen by the viewer; 404 when the user does not exist. */
  async profile(username: string, viewerId?: string): Promise<Profile> {
    const user = await this.userNamed(username);
    return this.toProfile(user, viewerId ? await this.isFollowing(viewerId, user.id) : false);
  }

  /** Follows a user; 403 when they blocked the viewer. */
  async follow(viewerId: string, username: string): Promise<Profile> {
    const user = await this.userNamed(username);
    if (user.id !== viewerId) {
      await atomically(async () => {
        await this.lockPair(viewerId, user.id);
        if (await this.hasBlocked(user.id, viewerId)) throw conduitError(403, 'profile', 'forbidden');
        const added = await this.follows.sql`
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
    await atomically(() => this.endFollow(viewerId, user.id));
    return this.toProfile(user, false);
  }

  /** Blocks a user and ends the follows between the two; blocking twice keeps the first block. */
  async block(viewerId: string, username: string): Promise<Block> {
    const user = await this.userNamed(username);
    if (user.id === viewerId) throw conduitError(422, 'username', "can't be yourself");
    return atomically(async () => {
      await this.lockPair(viewerId, user.id);
      await this.blocks.sql`
        INSERT INTO blocks (blocker_id, blocked_id) VALUES (${viewerId}, ${user.id}) ON CONFLICT DO NOTHING
      `;
      await this.endFollow(viewerId, user.id);
      await this.endFollow(user.id, viewerId);
      const [row] = await this.blocks.sql<{ createdAt: string }[]>`
        SELECT created_at FROM blocks WHERE blocker_id = ${viewerId} AND blocked_id = ${user.id}
      `;
      return toBlock(user, (row as { createdAt: string }).createdAt);
    });
  }

  /** Removes a block, also when there is none. */
  async unblock(viewerId: string, username: string): Promise<void> {
    const user = await this.userNamed(username);
    await this.blocks.delete({ blockerId: viewerId, blockedId: user.id });
  }

  /** The users the viewer blocks, the newest block first. */
  async blockList(viewerId: string): Promise<BlockList> {
    const rows = await this.blocks.find({ blockerId: viewerId }, { orderBy: 'createdAt DESC' });
    const users = new Map((await this.users.byIds(rows.map((row) => row.blockedId))).map((user) => [user.id, user]));
    const blocks = rows.flatMap((row) => {
      const user = users.get(row.blockedId);
      return user ? [toBlock(user, row.createdAt)] : [];
    });
    return { blocks, blocksCount: blocks.length };
  }

  /** The ids of the users the viewer blocks: what they write is left out of the lists the viewer sees. */
  async blockedIds(viewerId: string | undefined): Promise<string[]> {
    if (!viewerId) return [];
    const rows = await this.blocks.find({ blockerId: viewerId });
    return rows.map((row) => row.blockedId);
  }

  async hasBlocked(blockerId: string, blockedId: string): Promise<boolean> {
    return this.blocks.exists({ blockerId, blockedId });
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

  /** The id of a username, or undefined. */
  async idOf(username: string): Promise<string | undefined> {
    return (await this.users.byUsername(username))?.id;
  }

  /** The ids of the users whose username contains the text, in any case. */
  async idsNamedLike(text: string): Promise<string[]> {
    return this.users.idsNamedLike(text);
  }

  private async endFollow(followerId: string, followeeId: string): Promise<void> {
    const { success } = await this.follows.delete({ followerId, followeeId });
    if (success) await this.followChanged(followerId, followeeId, false);
  }

  /** Makes a follow and a block between two users wait for each other, so that no follow outlives a block. */
  private async lockPair(a: string, b: string): Promise<void> {
    const pair = [a, b].sort().join(' ');
    await this.follows.sql`SELECT pg_advisory_xact_lock(hashtextextended(${pair}, 0))`;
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
