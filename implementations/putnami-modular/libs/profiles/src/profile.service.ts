import type { Repository } from '@putnami/database';
import type { IdentityService, UserSummary } from 'identity';
import { notFound } from 'kernel';
import type { FollowsTable } from './follows.table';

/** A user as another user sees them. */
export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

/** Profiles and follows. */
export class ProfileService {
  constructor(
    private readonly follows: Repository<typeof FollowsTable>,
    private readonly identity: IdentityService,
  ) {}

  async get(username: string, viewerId?: string): Promise<Profile> {
    const user = await this.identity.findByUsername(username);
    if (!user) throw notFound('profile');
    return this.profile(user, viewerId ? await this.isFollowing(viewerId, user.id) : false);
  }

  async follow(viewerId: string, username: string): Promise<Profile> {
    const user = await this.identity.findByUsername(username);
    if (!user) throw notFound('profile');
    if (!(await this.follows.exists({ followerId: viewerId, followeeId: user.id }))) {
      await this.follows.save({ followerId: viewerId, followeeId: user.id } as never);
    }
    return this.profile(user, true);
  }

  async unfollow(viewerId: string, username: string): Promise<Profile> {
    const user = await this.identity.findByUsername(username);
    if (!user) throw notFound('profile');
    await this.follows.delete({ followerId: viewerId, followeeId: user.id });
    return this.profile(user, false);
  }

  /** The ids of the users a viewer follows. */
  async followeeIds(viewerId: string): Promise<string[]> {
    const rows = await this.follows.find({ followerId: viewerId });
    return rows.map((r) => r.followeeId);
  }

  /** The id of a user by name, for filters such as "articles by". */
  async userIdOf(username: string): Promise<string | undefined> {
    return (await this.identity.findByUsername(username))?.id;
  }

  /** The profiles of several users at once, as the viewer sees them. */
  async profilesOf(userIds: readonly string[], viewerId?: string): Promise<Map<string, Profile>> {
    const users = await this.identity.findByIds(userIds);
    const followed = new Set(viewerId && users.size > 0 ? await this.followeeIds(viewerId) : []);
    const result = new Map<string, Profile>();
    for (const [id, user] of users) result.set(id, this.profile(user, followed.has(id)));
    return result;
  }

  private async isFollowing(viewerId: string, userId: string) {
    return this.follows.exists({ followerId: viewerId, followeeId: userId });
  }

  private profile(user: UserSummary, following: boolean): Profile {
    return { username: user.username, bio: user.bio, image: user.image, following };
  }
}
