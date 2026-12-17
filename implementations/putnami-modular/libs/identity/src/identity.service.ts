import { conflict, type ErrorMap, invalid, unauthorized } from 'kernel';
import type { PasswordHasher } from './passwords';
import type { UserRepository, UserRow } from './tables';
import type { TokenService } from './tokens';

/** A user as the other domains and the frontend see it: never its password hash. */
export interface User {
  id: string;
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
}

/** The user the API answers, with a fresh token. */
export interface AuthenticatedUser extends User {
  token: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

const blank = (value: unknown) => typeof value !== 'string' || value.trim() === '';

const toUser = (row: UserRow): User => ({
  id: row.id,
  username: row.username,
  email: row.email,
  bio: row.bio ?? null,
  image: row.image ?? null,
});

/** An optional profile text: an empty string or null clears it. */
const optionalText = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value : null;

export interface RegisterInput {
  username?: unknown;
  email?: unknown;
  password?: unknown;
}

export interface LoginInput {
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

/** Registration, login, the current user and its settings: the public service of the identity domain. */
export class IdentityService {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async register(input: RegisterInput): Promise<AuthenticatedUser> {
    const errors: ErrorMap = {};
    if (blank(input.username)) errors['username'] = ["can't be blank"];
    if (blank(input.email)) errors['email'] = ["can't be blank"];
    else if (!EMAIL.test(String(input.email).trim())) errors['email'] = ['is invalid'];
    if (blank(input.password)) errors['password'] = ["can't be blank"];
    else if (String(input.password).length < MIN_PASSWORD)
      errors['password'] = [`is too short (minimum is ${MIN_PASSWORD} characters)`];
    if (Object.keys(errors).length > 0) throw invalid(errors);

    const username = String(input.username).trim();
    const email = String(input.email).trim().toLowerCase();
    await this.assertAvailable(username, email);

    const row = await this.users.save({
      id: crypto.randomUUID(),
      username,
      email,
      passwordHash: await this.passwords.hash(String(input.password)),
    });
    return this.withToken(toUser(row));
  }

  async login(input: LoginInput): Promise<AuthenticatedUser> {
    const errors: ErrorMap = {};
    if (blank(input.email)) errors['email'] = ["can't be blank"];
    else if (!EMAIL.test(String(input.email).trim())) errors['email'] = ['is invalid'];
    if (blank(input.password)) errors['password'] = ["can't be blank"];
    if (Object.keys(errors).length > 0) throw invalid(errors);

    const row = await this.users.findByEmail(String(input.email).trim().toLowerCase());
    if (!row || !(await this.passwords.verify(String(input.password), row.passwordHash))) {
      throw unauthorized({ credentials: ['invalid'] });
    }
    return this.withToken(toUser(row));
  }

  /** The user a token names, or `undefined` when the token is invalid or its user is gone. */
  async authenticate(token: string): Promise<User | undefined> {
    const id = this.tokens.verify(token);
    return id ? this.findById(id) : undefined;
  }

  /** The user id a token names, checked without a database read. */
  userIdOf(token: string): string | undefined {
    return this.tokens.verify(token);
  }

  async current(id: string): Promise<AuthenticatedUser> {
    const user = await this.findById(id);
    if (!user) throw unauthorized({ token: ['is invalid'] });
    return this.withToken(user);
  }

  async update(id: string, input: UpdateInput): Promise<AuthenticatedUser> {
    const row = await this.users.get({ id });
    if (!row) throw unauthorized({ token: ['is invalid'] });

    const errors: ErrorMap = {};
    const next: Partial<UserRow> = { ...row };
    if ('username' in input) {
      if (blank(input.username)) errors['username'] = ["can't be blank"];
      else next.username = String(input.username).trim();
    }
    if ('email' in input) {
      if (blank(input.email)) errors['email'] = ["can't be blank"];
      else if (!EMAIL.test(String(input.email).trim())) errors['email'] = ['is invalid'];
      else next.email = String(input.email).trim().toLowerCase();
    }
    if ('password' in input) {
      if (blank(input.password)) errors['password'] = ["can't be blank"];
      else if (String(input.password).length < MIN_PASSWORD) {
        errors['password'] = [`is too short (minimum is ${MIN_PASSWORD} characters)`];
      } else next.passwordHash = await this.passwords.hash(String(input.password));
    }
    if ('bio' in input) next.bio = optionalText(input.bio) ?? undefined;
    if ('image' in input) next.image = optionalText(input.image) ?? undefined;
    if (Object.keys(errors).length > 0) throw invalid(errors);

    await this.assertAvailable(
      next.username !== row.username ? next.username : undefined,
      next.email !== row.email ? next.email : undefined,
    );
    const saved = await this.users.save(next);
    return this.withToken(toUser(saved));
  }

  async findById(id: string): Promise<User | undefined> {
    const row = await this.users.get({ id });
    return row ? toUser(row) : undefined;
  }

  async findByUsername(username: string): Promise<User | undefined> {
    const row = await this.users.findByUsername(username);
    return row ? toUser(row) : undefined;
  }

  async findByIds(ids: string[]): Promise<User[]> {
    return (await this.users.findByIds([...new Set(ids)])).map(toUser);
  }

  private async assertAvailable(username: string | undefined, email: string | undefined): Promise<void> {
    const errors: ErrorMap = {};
    if (username !== undefined && (await this.users.findByUsername(username))) {
      errors['username'] = ['has already been taken'];
    }
    if (email !== undefined && (await this.users.findByEmail(email))) errors['email'] = ['has already been taken'];
    if (Object.keys(errors).length > 0) throw conflict(errors);
  }

  private withToken(user: User): AuthenticatedUser {
    return { ...user, token: this.tokens.sign(user.id, user.username) };
  }
}
