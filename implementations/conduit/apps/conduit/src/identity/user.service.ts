import type { Repository } from '@putnami/database';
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

/** Registration, login, the current user and its changes. */
export class UserService {
  constructor(private readonly users: Repository<typeof UsersTable>) {}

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
    return this.authenticated(toUser(await this.users.save(next)));
  }

  /** Refuses a password that is not the user's. */
  async confirmPassword(userId: string, password: unknown): Promise<void> {
    if (isBlank(password)) throw conduitError(422, 'password', "can't be blank");
    const row = await this.users.get({ id: userId });
    if (!row || !(await Bun.password.verify(String(password), row.passwordHash))) {
      throw conduitError(403, 'password', 'is invalid');
    }
  }

  async remove(userId: string): Promise<void> {
    await this.users.delete({ id: userId });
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
    const rows = await this.users.find({ id: { in: [...new Set(ids)] } });
    return rows.map(toUser);
  }

  /** The ids of the users whose name contains this text, in any case. */
  async idsNamedLike(text: string): Promise<string[]> {
    const conn = await this.users.conn('read');
    const rows = await conn<{ id: string }[]>`SELECT id FROM users WHERE strpos(lower(username), lower(${text})) > 0`;
    return rows.map((row) => row.id);
  }

  private authenticated(user: User): AuthenticatedUser {
    const { id, ...rest } = user;
    return { ...rest, token: issueToken(id) };
  }
}
