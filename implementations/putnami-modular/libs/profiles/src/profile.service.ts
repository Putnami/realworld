import type { Repository } from '@putnami/database';
import { domainError, type IdentityService, type PublicUser } from 'identity';
import type { FollowsTable } from './follows.table';

export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

const profileOf = (user: PublicUser, following: boolean): Profile => ({
  username: user.username,
  bio: user.bio,
  image: user.image,
  following,
});

/** Profiles and follows. */
export class ProfileService {
  constructor(
    private readonly identity: IdentityService,
    private readonly follows: Repository<typeof FollowsTable>,
  ) {}

  async get(username: string, viewerId?: string): Promise<Profile> {
    const user = await this.userNamed(username);
    return profileOf(user, viewerId ? await this.follows.exists({ followerId: viewerId, followeeId: user.id }) : false);
  }

  async follow(viewerId: string, username: string): Promise<Profile> {
    const user = await this.userNamed(username);
    await this.follows
      .sql`INSERT INTO follows (follower_id, followee_id) VALUES (${viewerId}, ${user.id}) ON CONFLICT DO NOTHING`;
    return profileOf(user, true);
  }

  async unfollow(viewerId: string, username: string): Promise<Profile> {
    const user = await this.userNamed(username);
    await this.follows.sql`DELETE FROM follows WHERE follower_id = ${viewerId} AND followee_id = ${user.id}`;
    return profileOf(user, false);
  }

  /** The profiles of these users, as the viewer sees them, keyed by user id. */
  async profilesOf(userIds: readonly string[], viewerId?: string): Promise<Map<string, Profile>> {
    const users = await this.identity.byIds(userIds);
    const followed = viewerId ? new Set(await this.followeeIds(viewerId)) : new Set<string>();
    return new Map([...users].map(([id, user]) => [id, profileOf(user, followed.has(id))]));
  }

  /** The ids of the users the viewer follows. */
  async followeeIds(viewerId: string): Promise<string[]> {
    const rows = await this.follows.find({ followerId: viewerId });
    return rows.map((row) => row.followeeId);
  }

  private async userNamed(username: string): Promise<PublicUser> {
    const user = await this.identity.byUsername(username);
    if (!user) throw domainError(404, 'profile', 'not found');
    return user;
  }
}
