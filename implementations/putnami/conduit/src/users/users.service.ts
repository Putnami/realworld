import { database, type Repository, RepositoryError } from '@putnami/database';
import { signToken } from '../auth/jwt';
import { DomainError, notFound, taken } from '../lib/errors';
import type { UserRow, UsersTable } from './users.table';

/** The user of the API answers: the account and its token. */
export interface AuthUser {
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
  token: string;
}

/** A user as another user sees it. */
export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

export interface UserChanges {
  username?: string;
  email?: string;
  password?: string;
  bio?: string | null;
  image?: string | null;
}

/** The users domain: accounts, credentials, profiles and follows. */
export class UserService {
  constructor(private readonly users: Repository<typeof UsersTable>) {}

  toAuthUser(user: UserRow): AuthUser {
    return { username: user.username, email: user.email, bio: user.bio, image: user.image, token: signToken(user.id) };
  }

  async register(username: string, email: string, password: string): Promise<UserRow> {
    await this.assertFree({ username, email });
    const passwordHash = await Bun.password.hash(password);
    return this.save({ id: crypto.randomUUID(), username, email, passwordHash, bio: null, image: null });
  }

  /** The user these credentials name, or a 401. */
  async login(email: string, password: string): Promise<UserRow> {
    const user = await this.users.findOne({ email });
    if (!user || !(await Bun.password.verify(password, user.passwordHash))) {
      throw new DomainError(401, 'credentials', 'invalid');
    }
    return user;
  }

  get(id: string): Promise<UserRow | undefined> {
    return this.users.get({ id });
  }

  async require(id: string): Promise<UserRow> {
    const user = await this.users.get({ id });
    if (!user) throw notFound('user');
    return user;
  }

  findByUsername(username: string): Promise<UserRow | undefined> {
    return this.users.findOne({ username });
  }

  async update(id: string, changes: UserChanges): Promise<UserRow> {
    const user = await this.require(id);
    await this.assertFree(
      {
        username: changes.username !== user.username ? changes.username : undefined,
        email: changes.email !== user.email ? changes.email : undefined,
      },
      id,
    );
    const next: UserRow = {
      ...user,
      username: changes.username ?? user.username,
      email: changes.email ?? user.email,
      bio: changes.bio === undefined ? user.bio : changes.bio,
      image: changes.image === undefined ? user.image : changes.image,
      passwordHash: changes.password ? await Bun.password.hash(changes.password) : user.passwordHash,
    };
    return this.save(next);
  }

  async profile(username: string, viewer: string | null): Promise<Profile> {
    const user = await this.findByUsername(username);
    if (!user) throw notFound('profile');
    return {
      username: user.username,
      bio: user.bio,
      image: user.image,
      following: await this.isFollowing(viewer, user.id),
    };
  }

  async follow(viewer: string, username: string, follow: boolean): Promise<Profile> {
    const user = await this.findByUsername(username);
    if (!user) throw notFound('profile');
    const db = await database();
    if (follow) {
      await db`INSERT INTO follows (follower_id, followee_id) VALUES (${viewer}, ${user.id}) ON CONFLICT DO NOTHING`;
    } else {
      await db`DELETE FROM follows WHERE follower_id = ${viewer} AND followee_id = ${user.id}`;
    }
    return { username: user.username, bio: user.bio, image: user.image, following: follow };
  }

  private async isFollowing(viewer: string | null, userId: string): Promise<boolean> {
    if (!viewer) return false;
    const db = await database();
    const rows = await db`SELECT 1 FROM follows WHERE follower_id = ${viewer} AND followee_id = ${userId}`;
    return rows.length > 0;
  }

  private async assertFree(fields: { username?: string; email?: string }, self?: string): Promise<void> {
    for (const field of ['username', 'email'] as const) {
      const value = fields[field];
      if (value === undefined) continue;
      const existing = await this.users.findOne({ [field]: value });
      if (existing && existing.id !== self) throw taken(field);
    }
  }

  private async save(user: UserRow): Promise<UserRow> {
    try {
      return await this.users.save(user);
    } catch (error) {
      if (error instanceof RepositoryError && error.code === 'UNIQUE_VIOLATION') {
        throw taken(error.constraint?.includes('email') ? 'email' : 'username');
      }
      throw error;
    }
  }
}
