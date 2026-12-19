import { issueToken } from '../auth/jwt';
import { AppError, blank, invalid, notFound, taken } from '../lib/errors';
import type { UserRow, UsersRepository } from './users.table';

export interface User {
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
  token: string;
}

export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

/** Fields a client sends to register, sign in or update; any of them may be absent or of the wrong type. */
export type UserInput = Record<string, unknown>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

function requiredString(input: UserInput, field: string): string {
  const value = input[field];
  if (typeof value !== 'string' || value.trim() === '') throw blank(field);
  return value;
}

function email(input: UserInput): string {
  const value = requiredString(input, 'email').trim();
  if (!EMAIL.test(value)) throw invalid('email');
  return value;
}

/** An optional text field: empty or null clears it. */
function nullable(value: unknown, field: string): string | null {
  if (value === null || value === '') return null;
  if (typeof value !== 'string') throw invalid(field);
  return value;
}

/** The users domain: accounts, sign-in, profiles and follows. */
export class UserService {
  constructor(private readonly users: UsersRepository) {}

  toUser(row: UserRow): User {
    return { username: row.username, email: row.email, bio: row.bio, image: row.image, token: issueToken(row) };
  }

  async register(input: UserInput): Promise<User> {
    const username = requiredString(input, 'username').trim();
    const address = email(input);
    const password = requiredString(input, 'password');
    if (await this.users.findByUsername(username)) throw taken('username');
    if (await this.users.findByEmail(address)) throw taken('email');
    const row = await this.users.insert({ username, email: address, passwordHash: await Bun.password.hash(password) });
    return this.toUser(row);
  }

  async login(input: UserInput): Promise<User> {
    const address = email(input);
    const password = requiredString(input, 'password');
    const row = await this.users.findByEmail(address);
    if (!row || !(await Bun.password.verify(password, row.passwordHash))) {
      throw new AppError(401, 'credentials', 'invalid');
    }
    return this.toUser(row);
  }

  async current(id: number): Promise<UserRow> {
    const row = await this.users.get({ id });
    if (!row) throw new AppError(401, 'token', 'is missing');
    return row;
  }

  async update(id: number, input: UserInput): Promise<User> {
    const changes: Partial<Omit<UserRow, 'id'>> = {};
    if ('username' in input) {
      const username = requiredString(input, 'username').trim();
      const other = await this.users.findByUsername(username);
      if (other && other.id !== id) throw taken('username');
      changes.username = username;
    }
    if ('email' in input) {
      const address = email(input);
      const other = await this.users.findByEmail(address);
      if (other && other.id !== id) throw taken('email');
      changes.email = address;
    }
    if ('password' in input) {
      const password = input['password'];
      if (typeof password !== 'string' || password === '') throw blank('password');
      if (password.length < MIN_PASSWORD)
        throw new AppError(422, 'password', `is too short (minimum is ${MIN_PASSWORD} characters)`);
      changes.passwordHash = await Bun.password.hash(password);
    }
    if ('bio' in input) changes.bio = nullable(input['bio'], 'bio');
    if ('image' in input) changes.image = nullable(input['image'], 'image');
    return this.toUser(await this.users.update(id, changes));
  }

  async profile(username: string, viewerId?: number): Promise<Profile> {
    const row = await this.users.findByUsername(username);
    if (!row) throw notFound('profile');
    return this.toProfile(row, await this.users.isFollowing(viewerId, row.id));
  }

  async follow(viewerId: number, username: string, follow: boolean): Promise<Profile> {
    const row = await this.users.findByUsername(username);
    if (!row) throw notFound('profile');
    if (follow) await this.users.follow(viewerId, row.id);
    else await this.users.unfollow(viewerId, row.id);
    return this.toProfile(row, follow);
  }

  private toProfile(row: UserRow, following: boolean): Profile {
    return { username: row.username, bio: row.bio, image: row.image, following };
  }
}
