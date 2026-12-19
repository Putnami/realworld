import type { Repository } from '@putnami/database';
import { conduitError } from './errors';
import { signToken, verifyToken } from './jwt';
import type { UserRow, UsersTable } from './users.table';

/** A user as other domains see it: no password hash. */
export interface User {
  id: string;
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
}

/** The user the API answers after registration, login or update. */
export interface AuthUser {
  email: string;
  token: string;
  username: string;
  bio: string | null;
  image: string | null;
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

/** A partial update: a key that is present is changed, `null` included. */
export type UserUpdate = Partial<Record<'username' | 'email' | 'password' | 'bio' | 'image', unknown>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

const blank = (value: unknown): boolean => typeof value !== 'string' || value.trim() === '';

function toUser(row: UserRow): User {
  return { id: row.id, username: row.username, email: row.email, bio: row.bio ?? null, image: row.image ?? null };
}

/** Optional text: an empty string or null clears it. */
function optionalText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/** The identity domain: accounts, passwords and tokens. */
export class IdentityService {
  constructor(private readonly users: Repository<typeof UsersTable>) {}

  async register(input: Registration): Promise<User> {
    if (blank(input.username)) throw conduitError(422, 'username', "can't be blank");
    if (blank(input.email)) throw conduitError(422, 'email', "can't be blank");
    if (blank(input.password)) throw conduitError(422, 'password', "can't be blank");
    const username = String(input.username).trim();
    const email = String(input.email).trim().toLowerCase();
    const password = String(input.password);
    if (!EMAIL.test(email)) throw conduitError(422, 'email', 'is invalid');
    if (password.length < MIN_PASSWORD)
      throw conduitError(422, 'password', `is too short (minimum is ${MIN_PASSWORD} characters)`);
    if (await this.users.findOne({ username })) throw conduitError(409, 'username', 'has already been taken');
    if (await this.users.findOne({ email })) throw conduitError(409, 'email', 'has already been taken');
    const row = await this.users.save({
      id: crypto.randomUUID(),
      username,
      email,
      passwordHash: await Bun.password.hash(password),
      bio: null,
      image: null,
    });
    return toUser(row);
  }

  async login(input: Credentials): Promise<User> {
    if (blank(input.email)) throw conduitError(422, 'email', "can't be blank");
    if (blank(input.password)) throw conduitError(422, 'password', "can't be blank");
    const email = String(input.email).trim().toLowerCase();
    if (!EMAIL.test(email)) throw conduitError(422, 'email', 'is invalid');
    const row = await this.users.findOne({ email });
    if (!row || !(await Bun.password.verify(String(input.password), row.passwordHash))) {
      throw conduitError(401, 'credentials', 'invalid');
    }
    return toUser(row);
  }

  async update(id: string, patch: UserUpdate): Promise<User> {
    const row = await this.users.get({ id });
    if (!row) throw conduitError(404, 'user', 'not found');
    const next: UserRow = { ...row };
    if ('username' in patch) {
      if (blank(patch.username)) throw conduitError(422, 'username', "can't be blank");
      const username = String(patch.username).trim();
      if (username !== row.username && (await this.users.findOne({ username }))) {
        throw conduitError(409, 'username', 'has already been taken');
      }
      next.username = username;
    }
    if ('email' in patch) {
      if (blank(patch.email)) throw conduitError(422, 'email', "can't be blank");
      const email = String(patch.email).trim().toLowerCase();
      if (!EMAIL.test(email)) throw conduitError(422, 'email', 'is invalid');
      if (email !== row.email && (await this.users.findOne({ email }))) {
        throw conduitError(409, 'email', 'has already been taken');
      }
      next.email = email;
    }
    if ('password' in patch) {
      if (blank(patch.password)) throw conduitError(422, 'password', "can't be blank");
      const password = String(patch.password);
      if (password.length < MIN_PASSWORD) {
        throw conduitError(422, 'password', `is too short (minimum is ${MIN_PASSWORD} characters)`);
      }
      next.passwordHash = await Bun.password.hash(password);
    }
    if ('bio' in patch) next.bio = optionalText(patch.bio);
    if ('image' in patch) next.image = optionalText(patch.image);
    return toUser(await this.users.save(next));
  }

  async get(id: string): Promise<User | undefined> {
    const row = await this.users.get({ id });
    return row ? toUser(row) : undefined;
  }

  async findByUsername(username: string): Promise<User | undefined> {
    const row = await this.users.findOne({ username });
    return row ? toUser(row) : undefined;
  }

  async findByIds(ids: readonly string[]): Promise<Map<string, User>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const rows = await this.users.find({ id: { in: unique } });
    return new Map(rows.map((row) => [row.id, toUser(row)]));
  }

  /** The user with a fresh token, as the API answers it. */
  authUser(user: User): AuthUser {
    return { email: user.email, token: signToken(user.id), username: user.username, bio: user.bio, image: user.image };
  }

  /** The id of the user a session token names, or undefined when it is invalid or expired. */
  verifyToken(token: string): Promise<string | undefined> {
    return verifyToken(token);
  }
}
