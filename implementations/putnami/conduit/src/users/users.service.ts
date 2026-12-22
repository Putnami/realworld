import { ConduitError, conflict, notFound, unauthorized } from '../domain/errors';
import { checkEmail, checkPassword } from '../domain/validation';
import { signToken } from '../auth/jwt';
import type { CurrentUser, Profile } from '../lib/types';
import type { UserRepository } from './users.repository';
import type { UserRow } from './users.table';

export interface UserChanges {
  email?: string;
  username?: string;
  password?: string;
  bio?: string | null;
  image?: string | null;
}

/** Registration, login, the current user's settings, profiles and follows. */
export class UserService {
  constructor(private readonly users: UserRepository) {}

  toCurrentUser(user: UserRow, token = signToken(user.id, user.username)): CurrentUser {
    return { email: user.email, token, username: user.username, bio: user.bio ?? null, image: user.image ?? null };
  }

  async register(username: string, email: string, password: string): Promise<UserRow> {
    checkEmail(email);
    checkPassword(password);
    if (await this.users.byUsername(username)) throw conflict('username');
    if (await this.users.byEmail(email)) throw conflict('email');
    const passwordHash = await Bun.password.hash(password);
    return this.users.save({ id: crypto.randomUUID(), username, email, passwordHash, bio: null, image: null });
  }

  async login(email: string, password: string): Promise<UserRow> {
    const user = await this.users.byEmail(email);
    if (!user || !(await Bun.password.verify(password, user.passwordHash))) {
      throw new ConduitError(401, { credentials: ['invalid'] });
    }
    return user;
  }

  async byId(id: string | undefined): Promise<UserRow | undefined> {
    return id ? this.users.get({ id }) : undefined;
  }

  async current(id: string | undefined): Promise<UserRow> {
    const user = await this.byId(id);
    if (!user) throw unauthorized();
    return user;
  }

  async update(id: string, changes: UserChanges): Promise<UserRow> {
    const user = await this.current(id);
    if (changes.email !== undefined && changes.email !== user.email) {
      checkEmail(changes.email);
      if (await this.users.byEmail(changes.email)) throw conflict('email');
    }
    if (changes.username !== undefined && changes.username !== user.username) {
      if (await this.users.byUsername(changes.username)) throw conflict('username');
    }
    if (changes.password !== undefined) checkPassword(changes.password);
    const next: UserRow = {
      ...user,
      email: changes.email ?? user.email,
      username: changes.username ?? user.username,
      bio: changes.bio === undefined ? user.bio : changes.bio,
      image: changes.image === undefined ? user.image : changes.image,
      passwordHash: changes.password ? await Bun.password.hash(changes.password) : user.passwordHash,
    };
    return this.users.save(next);
  }

  async profile(username: string, viewerId?: string): Promise<Profile> {
    const user = await this.users.byUsername(username);
    if (!user) throw notFound('profile');
    return this.users.profileOf(user, viewerId);
  }

  async follow(viewerId: string, username: string, follow: boolean): Promise<Profile> {
    const target = await this.users.byUsername(username);
    if (!target) throw notFound('profile');
    if (follow) {
      if (target.id !== viewerId) await this.users.follow(viewerId, target.id);
    } else {
      await this.users.unfollow(viewerId, target.id);
    }
    return this.users.profileOf(target, viewerId);
  }
}
