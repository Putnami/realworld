import type { IdentityService } from 'identity';
import { DomainError } from 'kernel';
import type { FollowsRepository } from './follows.repository';

/** A user as another user sees them. */
export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

export class ProfileService {
  constructor(
    private readonly follows: FollowsRepository,
    private readonly identity: IdentityService,
  ) {}

  async get(username: string, viewerId?: number): Promise<Profile> {
    const user = await this.identity.findByUsername(username);
    if (!user) throw DomainError.notFound('profile');
    const following = viewerId ? (await this.follows.followedAmong(viewerId, [user.id])).has(user.id) : false;
    return { username: user.username, bio: user.bio, image: user.image, following };
  }

  async follow(viewerId: number, username: string): Promise<Profile> {
    const user = await this.identity.findByUsername(username);
    if (!user) throw DomainError.notFound('profile');
    if (user.id !== viewerId) await this.follows.follow(viewerId, user.id);
    return this.get(username, viewerId);
  }

  async unfollow(viewerId: number, username: string): Promise<Profile> {
    const user = await this.identity.findByUsername(username);
    if (!user) throw DomainError.notFound('profile');
    await this.follows.unfollow(viewerId, user.id);
    return this.get(username, viewerId);
  }

  /** Profiles of several users at once, keyed by user id, as `viewerId` sees them. */
  async byUserIds(userIds: number[], viewerId?: number): Promise<Map<number, Profile>> {
    const users = await this.identity.findByIds(userIds);
    const followed = viewerId ? await this.follows.followedAmong(viewerId, [...users.keys()]) : new Set<number>();
    const profiles = new Map<number, Profile>();
    for (const [id, user] of users) {
      profiles.set(id, { username: user.username, bio: user.bio, image: user.image, following: followed.has(id) });
    }
    return profiles;
  }

  /** The id of the user named `username`, for filters of other domains. */
  async userIdOf(username: string): Promise<number | undefined> {
    return (await this.identity.findByUsername(username))?.id;
  }

  async followedUserIds(viewerId: number): Promise<number[]> {
    return this.follows.followedBy(viewerId);
  }
}
