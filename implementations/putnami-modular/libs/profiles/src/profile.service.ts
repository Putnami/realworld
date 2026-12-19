import type { Repository } from '@putnami/database';
import { conduitError, type IdentityService, type User } from 'identity';
import type { FollowsTable } from './follows.table';

/** A user as the RealWorld API shows them to a viewer. */
export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

/** The profiles domain: public profiles and follows. */
export class ProfileService {
  constructor(
    private readonly identity: IdentityService,
    private readonly follows: Repository<typeof FollowsTable>,
  ) {}

  /** The profile of `username` as `viewerId` sees it; 404 when there is no such user. */
  async get(username: string, viewerId?: string): Promise<Profile> {
    const user = await this.requireUser(username);
    return this.toProfile(user, await this.isFollowing(viewerId, user.id));
  }

  async follow(viewerId: string, username: string): Promise<Profile> {
    const user = await this.requireUser(username);
    if (user.id !== viewerId && !(await this.isFollowing(viewerId, user.id))) {
      await this.follows.save({ followerId: viewerId, followeeId: user.id });
    }
    return this.toProfile(user, user.id !== viewerId);
  }

  async unfollow(viewerId: string, username: string): Promise<Profile> {
    const user = await this.requireUser(username);
    await this.follows.delete({ followerId: viewerId, followeeId: user.id });
    return this.toProfile(user, false);
  }

  /** The profiles of these users as `viewerId` sees them, by user id. */
  async profilesFor(userIds: readonly string[], viewerId?: string): Promise<Map<string, Profile>> {
    const users = await this.identity.findByIds(userIds);
    const followed = new Set<string>();
    if (viewerId && users.size > 0) {
      const rows = await this.follows.find({ followerId: viewerId, followeeId: { in: [...users.keys()] } });
      for (const row of rows) followed.add(row.followeeId);
    }
    const profiles = new Map<string, Profile>();
    for (const [id, user] of users) profiles.set(id, this.toProfile(user, followed.has(id)));
    return profiles;
  }

  /** The ids of the users `viewerId` follows. */
  async followeeIds(viewerId: string): Promise<string[]> {
    const rows = await this.follows.find({ followerId: viewerId });
    return rows.map((row) => row.followeeId);
  }

  private async isFollowing(viewerId: string | undefined, userId: string): Promise<boolean> {
    if (!viewerId) return false;
    return this.follows.exists({ followerId: viewerId, followeeId: userId });
  }

  private async requireUser(username: string): Promise<User> {
    const user = await this.identity.findByUsername(username);
    if (!user) throw conduitError(404, 'profile', 'not found');
    return user;
  }

  private toProfile(user: User, following: boolean): Profile {
    return { username: user.username, bio: user.bio, image: user.image, following };
  }
}
