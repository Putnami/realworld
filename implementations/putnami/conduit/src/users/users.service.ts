import type { Repository } from '@putnami/database';
import { signToken } from '../auth';
import { invalidCredentials, invalidField, notFound, taken } from '../lib';
import type { FollowsTable, UserRow, UsersTable } from './users.table';

/** The `user` of the RealWorld API: the authenticated user with its token. */
export interface AuthUser {
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
  token: string;
}

/** The `profile` of the RealWorld API, as the viewer sees it. */
export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

export interface UserChanges {
  username?: unknown;
  email?: unknown;
  password?: unknown;
  bio?: unknown;
  image?: unknown;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Reads a required, non-blank string field, or fails with the RealWorld 422. */
export function required(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw invalidField(field, "can't be blank");
  return value;
}

function password(value: unknown): string {
  const text = required(value, 'password');
  if (text.length < 8) throw invalidField('password', 'is too short (minimum is 8 characters)');
  return text;
}

function requiredEmail(value: unknown): string {
  const email = required(value, 'email').trim();
  if (!EMAIL.test(email)) throw invalidField('email', 'is invalid');
  return email;
}

/** A nullable text field: a string, or null for null or a blank string. */
function nullable(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw invalidField(field, 'is invalid');
  return value.trim() === '' ? null : value;
}

/** Users, their credentials and who follows whom. */
export class UserService {
  constructor(
    private readonly users: Repository<typeof UsersTable>,
    private readonly follows: Repository<typeof FollowsTable>,
  ) {}

  toAuthUser(user: UserRow, token = signToken(user.id)): AuthUser {
    return { username: user.username, email: user.email, bio: user.bio ?? null, image: user.image ?? null, token };
  }

  async register(input: { username?: unknown; email?: unknown; password?: unknown }): Promise<UserRow> {
    const username = required(input.username, 'username').trim();
    const email = requiredEmail(input.email);
    const plain = password(input.password);
    await this.assertFree(username, email);
    const passwordHash = await Bun.password.hash(plain);
    const [row] = await this.users.sql<UserRow[]>`
      INSERT INTO users (username, email, password_hash) VALUES (${username}, ${email}, ${passwordHash}) RETURNING *`;
    return row as UserRow;
  }

  async login(input: { email?: unknown; password?: unknown }): Promise<UserRow> {
    const email = requiredEmail(input.email);
    const password = required(input.password, 'password');
    const user = await this.users.findOne({ email });
    if (!user || !(await Bun.password.verify(password, user.passwordHash))) throw invalidCredentials();
    return user;
  }

  get(id: number): Promise<UserRow | undefined> {
    return this.users.get({ id });
  }

  async update(id: number, changes: UserChanges): Promise<UserRow> {
    const user = await this.users.get({ id });
    if (!user) throw notFound('user');
    const next: UserRow = { ...user };
    if (changes.username !== undefined) next.username = required(changes.username, 'username').trim();
    if (changes.email !== undefined) next.email = requiredEmail(changes.email);
    if (changes.password !== undefined) next.passwordHash = await Bun.password.hash(password(changes.password));
    if (changes.bio !== undefined) next.bio = nullable(changes.bio, 'bio');
    if (changes.image !== undefined) next.image = nullable(changes.image, 'image');
    await this.assertFree(
      next.username !== user.username ? next.username : undefined,
      next.email !== user.email ? next.email : undefined,
    );
    return this.users.save(next);
  }

  async profile(username: string, viewerId?: number): Promise<Profile> {
    const user = await this.users.findOne({ username });
    if (!user) throw notFound('profile');
    return this.profileOf(user, viewerId);
  }

  async follow(username: string, viewerId: number, follow: boolean): Promise<Profile> {
    const user = await this.users.findOne({ username });
    if (!user) throw notFound('profile');
    if (follow) {
      if (user.id !== viewerId) await this.follows.save({ followerId: viewerId, followeeId: user.id });
    } else {
      await this.follows.delete({ followerId: viewerId, followeeId: user.id });
    }
    return this.profileOf(user, viewerId);
  }

  private async profileOf(user: UserRow, viewerId?: number): Promise<Profile> {
    const following = viewerId ? await this.follows.exists({ followerId: viewerId, followeeId: user.id }) : false;
    return { username: user.username, bio: user.bio ?? null, image: user.image ?? null, following };
  }

  private async assertFree(username?: string, email?: string) {
    if (username && (await this.users.findOne({ username }))) throw taken('username');
    if (email && (await this.users.findOne({ email }))) throw taken('email');
  }
}
