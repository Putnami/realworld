import { type Repository, RepositoryError } from '@putnami/database';
import { invalid, isBlank, taken, unauthorized } from 'kernel';
import { signToken } from './tokens';
import type { UserRow, UsersTable } from './users.table';

/** What another domain may know of a user. */
export interface UserSummary {
  id: string;
  username: string;
  bio: string | null;
  image: string | null;
}

/** The signed-in user, as the API answers it. */
export interface AuthenticatedUser {
  email: string;
  token: string;
  username: string;
  bio: string | null;
  image: string | null;
}

export interface Registration {
  username?: string | null;
  email?: string | null;
  password?: string | null;
}

export interface UserChanges {
  username?: string | null;
  email?: string | null;
  password?: string | null;
  bio?: string | null;
  image?: string | null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

const summary = (u: UserRow): UserSummary => ({
  id: u.id,
  username: u.username,
  bio: u.bio ?? null,
  image: u.image ?? null,
});
const emptyToNull = (value: string | null | undefined) =>
  value === undefined ? undefined : value === null || value.trim() === '' ? null : value;

/** Registration, login and the user's own account. */
export class IdentityService {
  constructor(private readonly users: Repository<typeof UsersTable>) {}

  async register(input: Registration): Promise<AuthenticatedUser> {
    const username = input.username?.trim() ?? '';
    const email = input.email?.trim() ?? '';
    const password = input.password ?? '';
    if (isBlank(username)) throw invalid('username', "can't be blank");
    if (isBlank(email)) throw invalid('email', "can't be blank");
    if (!EMAIL.test(email)) throw invalid('email', 'is invalid');
    if (isBlank(password)) throw invalid('password', "can't be blank");
    await this.assertFree(username, email);
    const user = await this.save({
      id: crypto.randomUUID(),
      username,
      email,
      passwordHash: await Bun.password.hash(password, { algorithm: 'bcrypt', cost: 6 }),
      bio: null,
      image: null,
    });
    return this.authenticated(user);
  }

  async login(emailInput?: string | null, passwordInput?: string | null): Promise<AuthenticatedUser> {
    const email = emailInput?.trim() ?? '';
    const password = passwordInput ?? '';
    if (isBlank(email)) throw invalid('email', "can't be blank");
    if (!EMAIL.test(email)) throw invalid('email', 'is invalid');
    if (isBlank(password)) throw invalid('password', "can't be blank");
    const user = await this.byEmail(email);
    if (!user || !(await Bun.password.verify(password, user.passwordHash))) {
      throw unauthorized('credentials', 'invalid');
    }
    return this.authenticated(user);
  }

  /** The account of a signed-in user, or undefined when it no longer exists. */
  async current(userId: string): Promise<AuthenticatedUser | undefined> {
    const user = await this.users.get({ id: userId });
    return user ? this.authenticated(user) : undefined;
  }

  async update(userId: string, changes: UserChanges): Promise<AuthenticatedUser> {
    const user = await this.users.get({ id: userId });
    if (!user) throw unauthorized('token', 'is invalid');
    const next: UserRow = { ...user };
    if ('username' in changes) {
      if (isBlank(changes.username)) throw invalid('username', "can't be blank");
      next.username = (changes.username as string).trim();
    }
    if ('email' in changes) {
      if (isBlank(changes.email)) throw invalid('email', "can't be blank");
      const email = (changes.email as string).trim();
      if (!EMAIL.test(email)) throw invalid('email', 'is invalid');
      next.email = email;
    }
    if ('password' in changes) {
      const password = changes.password ?? '';
      if (isBlank(password)) throw invalid('password', "can't be blank");
      if (password.length < MIN_PASSWORD)
        throw invalid('password', `is too short (minimum is ${MIN_PASSWORD} characters)`);
      next.passwordHash = await Bun.password.hash(password, { algorithm: 'bcrypt', cost: 6 });
    }
    if ('bio' in changes) next.bio = emptyToNull(changes.bio) ?? null;
    if ('image' in changes) next.image = emptyToNull(changes.image) ?? null;
    await this.assertFree(
      next.username !== user.username ? next.username : undefined,
      next.email.toLowerCase() !== user.email.toLowerCase() ? next.email : undefined,
    );
    return this.authenticated(await this.save(next));
  }

  async findByUsername(username: string): Promise<UserSummary | undefined> {
    const user = await this.users.findOne({ username });
    return user ? summary(user) : undefined;
  }

  async findById(id: string): Promise<UserSummary | undefined> {
    const user = await this.users.get({ id });
    return user ? summary(user) : undefined;
  }

  async findByIds(ids: readonly string[]): Promise<Map<string, UserSummary>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const rows = await this.users.find({ id: { in: unique } });
    return new Map(rows.map((u) => [u.id, summary(u)]));
  }

  private authenticated(user: UserRow): AuthenticatedUser {
    return {
      email: user.email,
      token: signToken(user.id),
      username: user.username,
      bio: user.bio ?? null,
      image: user.image ?? null,
    };
  }

  private async byEmail(email: string): Promise<UserRow | undefined> {
    const conn = await this.users.conn('read');
    const [row] = await conn<{ id: string }[]>`SELECT id FROM users WHERE lower(email) = lower(${email}) LIMIT 1`;
    return row ? this.users.get({ id: row.id }) : undefined;
  }

  private async assertFree(username: string | undefined, email: string | undefined) {
    if (username !== undefined && (await this.users.findOne({ username }))) throw taken('username');
    if (email !== undefined && (await this.byEmail(email))) throw taken('email');
  }

  private async save(user: Omit<UserRow, 'createdAt'> & { createdAt?: string }): Promise<UserRow> {
    try {
      return await this.users.save(user as UserRow);
    } catch (error) {
      if (error instanceof RepositoryError && error.code === 'UNIQUE_VIOLATION') {
        throw taken(error.constraint?.includes('email') ? 'email' : 'username');
      }
      throw error;
    }
  }
}
