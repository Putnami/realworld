import { DomainError } from 'kernel';
import type { TokenService } from './token.service';
import type { UsersRepository } from './users.repository';
import type { UserRow } from './users.table';

/** A user as other domains and the application see it: never the password hash. */
export interface User {
  id: number;
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
}

/** The authenticated user, with a fresh token. */
export interface Session extends User {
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

export interface UserPatch {
  username?: unknown;
  email?: unknown;
  password?: unknown;
  bio?: unknown;
  image?: unknown;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

export class IdentityService {
  constructor(
    private readonly users: UsersRepository,
    private readonly tokens: TokenService,
  ) {}

  async register(input: Registration): Promise<Session> {
    const username = required(input.username, 'username');
    const email = required(input.email, 'email');
    const password = required(input.password, 'password');
    if (!EMAIL.test(email)) throw DomainError.invalid('email');
    if (await this.users.byUsername(username)) throw DomainError.taken('username');
    if (await this.users.byEmail(email)) throw DomainError.taken('email');
    const row = await this.users.insert({ username, email, passwordHash: await Bun.password.hash(password) });
    return this.session(row);
  }

  async login(input: Credentials): Promise<Session> {
    const email = required(input.email, 'email');
    const password = required(input.password, 'password');
    if (!EMAIL.test(email)) throw DomainError.invalid('email');
    const row = await this.users.byEmail(email);
    if (!row || !(await Bun.password.verify(password, row.passwordHash))) {
      throw new DomainError('unauthorized', 'credentials', 'invalid');
    }
    return this.session(row);
  }

  /** The user a verified token names, or undefined when it no longer exists. */
  async current(userId: number): Promise<Session | undefined> {
    const row = await this.users.byId(userId);
    return row ? this.session(row) : undefined;
  }

  async update(userId: number, patch: UserPatch): Promise<Session> {
    const fields: Parameters<UsersRepository['patch']>[1] = {};
    if ('username' in patch) {
      const username = required(patch.username, 'username');
      const other = await this.users.byUsername(username);
      if (other && other.id !== userId) throw DomainError.taken('username');
      fields.username = username;
    }
    if ('email' in patch) {
      const email = required(patch.email, 'email');
      if (!EMAIL.test(email)) throw DomainError.invalid('email');
      const other = await this.users.byEmail(email);
      if (other && other.id !== userId) throw DomainError.taken('email');
      fields.email = email;
    }
    if ('password' in patch) {
      const password = required(patch.password, 'password');
      if (password.length < MIN_PASSWORD)
        throw DomainError.invalid('password', `is too short (minimum is ${MIN_PASSWORD} characters)`);
      fields.passwordHash = await Bun.password.hash(password);
    }
    if ('bio' in patch) fields.bio = optional(patch.bio, 'bio');
    if ('image' in patch) fields.image = optional(patch.image, 'image');
    return this.session(await this.users.patch(userId, fields));
  }

  async findByUsername(username: string): Promise<User | undefined> {
    const row = await this.users.byUsername(username);
    return row ? toUser(row) : undefined;
  }

  async findByIds(ids: number[]): Promise<Map<number, User>> {
    const rows = await this.users.byIds([...new Set(ids)]);
    return new Map(rows.map((row) => [row.id, toUser(row)]));
  }

  private session(row: UserRow): Session {
    return { ...toUser(row), token: this.tokens.sign(row) };
  }
}

function toUser(row: UserRow): User {
  return { id: row.id, username: row.username, email: row.email, bio: row.bio || null, image: row.image || null };
}

function required(value: unknown, field: string): string {
  if (value === undefined || value === null || typeof value !== 'string' || value.trim() === '') {
    throw DomainError.blank(field);
  }
  return value.trim();
}

/** A nullable text field: empty means none. Undefined is written as NULL. */
function optional(value: unknown, field: string): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== 'string') throw DomainError.invalid(field);
  return value.trim() === '' ? undefined : value;
}
