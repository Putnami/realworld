import type { IdentityService, User } from 'identity';
import { notFound } from 'kernel';
import type { FollowRepository } from './tables';

/** A user as others see it: the RealWorld profile. */
export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

/** Profiles and follows: the public service of the profiles domain. */
export class ProfileService {
  constructor(
    private readonly identity: IdentityService,
    private readonly follows: FollowRepository,
  ) {}

  /** The profile of `username` as `viewerId` sees it; 404 `profile` when there is no such user. */
  async get(username: string, viewerId?: string): Promise<Profile> {
    const user = await this.userNamed(username);
    const following = viewerId ? (await this.follows.followedAmong(viewerId, [user.id])).has(user.id) : false;
    return toProfile(user, following);
  }

  async follow(viewerId: string, username: string): Promise<Profile> {
    const user = await this.userNamed(username);
    if (user.id !== viewerId) await this.follows.follow(viewerId, user.id);
    return toProfile(user, user.id !== viewerId);
  }

  async unfollow(viewerId: string, username: string): Promise<Profile> {
    const user = await this.userNamed(username);
    await this.follows.unfollow(viewerId, user.id);
    return toProfile(user, false);
  }

  /** The profiles of several users at once, keyed by user id, as `viewerId` sees them. */
  async profilesOf(userIds: string[], viewerId?: string): Promise<Map<string, Profile>> {
    const users = await this.identity.findByIds(userIds);
    const followed = viewerId
      ? await this.follows.followedAmong(
          viewerId,
          users.map((u) => u.id),
        )
      : new Set<string>();
    return new Map(users.map((user) => [user.id, toProfile(user, followed.has(user.id))]));
  }

  /** The ids of the users `viewerId` follows: the authors of its feed. */
  followeesOf(viewerId: string): Promise<string[]> {
    return this.follows.followeesOf(viewerId);
  }

  /** The user id behind a username, or `undefined`: the filters of article lists. */
  async userIdOf(username: string): Promise<string | undefined> {
    return (await this.identity.findByUsername(username))?.id;
  }

  private async userNamed(username: string): Promise<User> {
    const user = await this.identity.findByUsername(username);
    if (!user) throw notFound('profile');
    return user;
  }
}

const toProfile = (user: User, following: boolean): Profile => ({
  username: user.username,
  bio: user.bio,
  image: user.image,
  following,
});
