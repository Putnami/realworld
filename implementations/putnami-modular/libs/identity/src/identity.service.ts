import type { Repository } from '@putnami/database';
import { domainError } from './errors';
import { signToken } from './token';
import type { UserRow, UsersTable } from './users.table';

/** The signed-in user, as the API answers it. */
export interface AuthUser {
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
  token: string;
}

/** What other domains may know of a user. */
export interface PublicUser {
  id: string;
  username: string;
  bio: string | null;
  image: string | null;
}

export interface RegisterInput {
  username?: unknown;
  email?: unknown;
  password?: unknown;
}

export interface UpdateInput {
  username?: unknown;
  email?: unknown;
  password?: unknown;
  bio?: unknown;
  image?: unknown;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

const required = (field: string, value: unknown): string => {
  if (typeof value !== 'string' || value.trim() === '') throw domainError(422, field, "can't be blank");
  return value;
};

const email = (value: unknown): string => {
  const text = required('email', value).trim();
  if (!EMAIL.test(text)) throw domainError(422, 'email', 'is invalid');
  return text;
};

const password = (value: unknown): string => {
  const text = required('password', value);
  if (text.length < MIN_PASSWORD)
    throw domainError(422, 'password', `is too short (minimum is ${MIN_PASSWORD} characters)`);
  return text;
};

const optionalText = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value : null;

const toPublic = (row: UserRow): PublicUser => ({
  id: row.id,
  username: row.username,
  bio: row.bio ?? null,
  image: row.image ?? null,
});

/** Users, registration, login, password hashing and session tokens. */
export class IdentityService {
  constructor(private readonly users: Repository<typeof UsersTable>) {}

  async register(input: RegisterInput): Promise<AuthUser> {
    const username = required('username', input.username).trim();
    const mail = email(input.email);
    const secret = password(input.password);
    await this.assertFree(username, mail);
    const row = await this.users.save({
      id: crypto.randomUUID(),
      username,
      email: mail,
      passwordHash: await Bun.password.hash(secret),
      bio: null,
      image: null,
    });
    return this.authUser(row);
  }

  async login(input: { email?: unknown; password?: unknown }): Promise<AuthUser> {
    const mail = email(input.email);
    const secret = required('password', input.password);
    const row = await this.users.findOne({ email: mail });
    if (!row || !(await Bun.password.verify(secret, row.passwordHash)))
      throw domainError(401, 'credentials', 'invalid');
    return this.authUser(row);
  }

  /** The user a token names, or undefined when the account no longer exists. */
  async current(userId: string): Promise<AuthUser | undefined> {
    const row = await this.users.get({ id: userId });
    return row ? this.authUser(row) : undefined;
  }

  async update(userId: string, input: UpdateInput): Promise<AuthUser> {
    const row = await this.users.get({ id: userId });
    if (!row) throw domainError(401, 'token', 'is invalid');
    const next = { ...row };
    if ('username' in input) next.username = required('username', input.username).trim();
    if ('email' in input) next.email = email(input.email);
    if ('password' in input) next.passwordHash = await Bun.password.hash(password(input.password));
    if ('bio' in input) next.bio = optionalText(input.bio);
    if ('image' in input) next.image = optionalText(input.image);
    await this.assertFree(
      next.username === row.username ? undefined : next.username,
      next.email === row.email ? undefined : next.email,
    );
    return this.authUser(await this.users.save(next));
  }

  async byId(id: string): Promise<PublicUser | undefined> {
    const row = await this.users.get({ id });
    return row ? toPublic(row) : undefined;
  }

  async byUsername(username: string): Promise<PublicUser | undefined> {
    const row = await this.users.findOne({ username });
    return row ? toPublic(row) : undefined;
  }

  async byIds(ids: readonly string[]): Promise<Map<string, PublicUser>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const rows = await this.users.find({ id: { in: unique } });
    return new Map(rows.map((row) => [row.id, toPublic(row)]));
  }

  private async assertFree(username: string | undefined, mail: string | undefined): Promise<void> {
    if (username && (await this.users.findOne({ username })))
      throw domainError(409, 'username', 'has already been taken');
    if (mail && (await this.users.findOne({ email: mail }))) throw domainError(409, 'email', 'has already been taken');
  }

  private authUser(row: UserRow): AuthUser {
    return {
      username: row.username,
      email: row.email,
      bio: row.bio ?? null,
      image: row.image ?? null,
      token: signToken(row.id),
    };
  }
}
