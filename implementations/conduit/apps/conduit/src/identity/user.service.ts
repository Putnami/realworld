import type { Repository } from '@putnami/database';
import { atomically } from '../lib/transaction';
import { conduitError } from './errors';
import { issueToken } from './tokens';
import type { UserRow, UsersTable } from './users.table';

/** A user, without the password hash. */
export interface User {
  id: string;
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
}

/** The user of the RealWorld API: the user and their token. */
export interface AuthenticatedUser extends Omit<User, 'id'> {
  token: string;
}

export interface Registration {
  username?: unknown;
  email?: unknown;
  password?: unknown;
}

export interface Credentials {
  email?: unknown;
  password?: unknown;
}

export interface UserChanges {
  username?: unknown;
  email?: unknown;
  password?: unknown;
  bio?: unknown;
  image?: unknown;
}

/** Called with the id of each deleted user, in the transaction that deletes them. */
export type UserDeletedListener = (userId: string) => Promise<void>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

function isBlank(value: unknown): boolean {
  return typeof value !== 'string' || value.trim() === '';
}

function toUser(row: UserRow): User {
  return { id: row.id, username: row.username, email: row.email, bio: row.bio ?? null, image: row.image ?? null };
}

/** Empty strings clear a nullable field. */
function nullable(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

/** Registration, login, the current user, its changes and its deletion. */
export class UserService {
  private readonly deletedListeners: UserDeletedListener[] = [];

  constructor(private readonly users: Repository<typeof UsersTable>) {}

  /** Subscribes to user deletions: each domain drops what it keeps of the user. */
  onDelete(listener: UserDeletedListener): void {
    this.deletedListeners.push(listener);
  }

  async register(input: Registration): Promise<AuthenticatedUser> {
    if (isBlank(input.username)) throw conduitError(422, 'username', "can't be blank");
    if (isBlank(input.email)) throw conduitError(422, 'email', "can't be blank");
    if (isBlank(input.password)) throw conduitError(422, 'password', "can't be blank");
    const username = String(input.username).trim();
    const email = String(input.email).trim();
    if (!EMAIL.test(email)) throw conduitError(422, 'email', 'is invalid');
    if (await this.users.findOne({ username })) throw conduitError(409, 'username', 'has already been taken');
    if (await this.users.findOne({ email })) throw conduitError(409, 'email', 'has already been taken');
    const row = await this.users.save({
      id: crypto.randomUUID(),
      username,
      email,
      passwordHash: await Bun.password.hash(String(input.password)),
      bio: null,
      image: null,
    });
    return this.authenticated(toUser(row));
  }

  async login(input: Credentials): Promise<AuthenticatedUser> {
    if (isBlank(input.email)) throw conduitError(422, 'email', "can't be blank");
    if (isBlank(input.password)) throw conduitError(422, 'password', "can't be blank");
    const email = String(input.email).trim();
    if (!EMAIL.test(email)) throw conduitError(422, 'email', 'is invalid');
    const row = await this.users.findOne({ email });
    if (!row || !(await Bun.password.verify(String(input.password), row.passwordHash))) {
      throw conduitError(401, 'credentials', 'invalid');
    }
    return this.authenticated(toUser(row));
  }

  /** The signed-in user with a fresh token, or undefined when the user no longer exists. */
  async current(userId: string): Promise<AuthenticatedUser | undefined> {
    const user = await this.byId(userId);
    return user ? this.authenticated(user) : undefined;
  }

  async update(userId: string, changes: UserChanges): Promise<AuthenticatedUser> {
    const row = await this.users.get({ id: userId });
    if (!row) throw conduitError(401, 'token', 'is invalid');
    const next = { ...row };
    if ('username' in changes) {
      if (isBlank(changes.username)) throw conduitError(422, 'username', "can't be blank");
      const username = String(changes.username).trim();
      const owner = await this.users.findOne({ username });
      if (owner && owner.id !== userId) throw conduitError(409, 'username', 'has already been taken');
      next.username = username;
    }
    if ('email' in changes) {
      if (isBlank(changes.email)) throw conduitError(422, 'email', "can't be blank");
      const email = String(changes.email).trim();
      if (!EMAIL.test(email)) throw conduitError(422, 'email', 'is invalid');
      const owner = await this.users.findOne({ email });
      if (owner && owner.id !== userId) throw conduitError(409, 'email', 'has already been taken');
      next.email = email;
    }
    if ('password' in changes) {
      if (isBlank(changes.password)) throw conduitError(422, 'password', "can't be blank");
      const password = String(changes.password);
      if (password.length < MIN_PASSWORD) {
        throw conduitError(422, 'password', `is too short (minimum is ${MIN_PASSWORD} characters)`);
      }
      next.passwordHash = await Bun.password.hash(password);
    }
    if ('bio' in changes) next.bio = nullable(changes.bio);
    if ('image' in changes) next.image = nullable(changes.image);
    const saved = await atomically(async () => {
      // save() inserts a missing row: without the lock, it would bring back an account deleted in the meantime.
      const conn = await this.users.conn();
      const [kept] = await conn<{ id: string }[]>`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
      if (!kept) throw conduitError(401, 'token', 'is invalid');
      return this.users.save(next);
    });
    return this.authenticated(toUser(saved));
  }

  /** Deletes a user and all that the domains keep of them; 422 without their password, 403 with a wrong one. */
  async delete(userId: string, password: unknown): Promise<void> {
    if (isBlank(password)) throw conduitError(422, 'password', "can't be blank");
    const row = await this.users.get({ id: userId });
    if (!row) throw conduitError(401, 'token', 'is invalid');
    if (!(await Bun.password.verify(String(password), row.passwordHash))) {
      throw conduitError(403, 'password', 'is invalid');
    }
    await atomically(async () => {
      await this.users.delete({ id: userId });
      for (const listener of this.deletedListeners) await listener(userId);
    });
  }

  async exists(id: string): Promise<boolean> {
    return this.users.exists({ id });
  }

  async byId(id: string): Promise<User | undefined> {
    const row = await this.users.get({ id });
    return row ? toUser(row) : undefined;
  }

  async byUsername(username: string): Promise<User | undefined> {
    const row = await this.users.findOne({ username });
    return row ? toUser(row) : undefined;
  }

  async byIds(ids: readonly string[]): Promise<User[]> {
    if (ids.length === 0) return [];
    // Not find(), which returns 1000 rows at most.
    const conn = await this.users.conn('read');
    const rows = await conn<UserRow[]>`
      SELECT id, username, email, bio, image FROM users WHERE id = ANY(${[...new Set(ids)]}::text[]::uuid[])
    `;
    return rows.map(toUser);
  }

  /** The users whose username contains one of these words, ignoring case: one entry for each word they match. */
  async matching(words: readonly string[]): Promise<{ id: string; word: string }[]> {
    if (words.length === 0) return [];
    const conn = await this.users.conn('read');
    return conn<{ id: string; word: string }[]>`
      SELECT u.id, w.word FROM users u
      JOIN unnest(${[...words]}::text[]) AS w (word)
        ON strpos(lower(u.username COLLATE "und-x-icu"), lower(w.word COLLATE "und-x-icu")) > 0
    `;
  }

  private authenticated(user: User): AuthenticatedUser {
    const { id, ...rest } = user;
    return { ...rest, token: issueToken(id) };
  }
}
