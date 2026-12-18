import { db } from './db';
import { ApiError, notFound, Validation } from './errors';
import { signToken } from './jwt';

export interface UserRow {
  id: number;
  username: string;
  email: string;
  passwordHash: string;
  bio: string | null;
  image: string | null;
}

export interface AuthUser {
  email: string;
  token: string;
  username: string;
  bio: string | null;
  image: string | null;
}

export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

/** Reads a field of an untrusted body: a string, null, or absent. */
const field = (input: Record<string, unknown>, name: string): string | null | undefined => {
  if (!(name in input)) return undefined;
  const value = input[name];
  if (value === null) return null;
  return typeof value === 'string' ? value : String(value);
};

const blank = (value: string | null | undefined) => value === undefined || value === null || value.trim() === '';
const emptyToNull = (value: string | null | undefined) =>
  value === undefined || value === null || value.trim() === '' ? null : value;

export const toAuthUser = (user: UserRow): AuthUser => ({
  email: user.email,
  token: signToken(user.id, user.username),
  username: user.username,
  bio: user.bio,
  image: user.image,
});

export async function findUserById(id: number): Promise<UserRow | undefined> {
  const sql = await db();
  const [row] = await sql<UserRow[]>`SELECT * FROM users WHERE id = ${id}`;
  return row;
}

const hashPassword = (password: string) => Bun.password.hash(password, { algorithm: 'bcrypt', cost: 4 });

async function assertUnique(username: string | undefined, email: string | undefined, exceptId?: number) {
  const sql = await db();
  const errors = new Validation();
  if (username !== undefined) {
    const [taken] = await sql`SELECT 1 FROM users WHERE username = ${username} AND id <> ${exceptId ?? 0}`;
    if (taken) errors.add('username', 'has already been taken');
  }
  if (email !== undefined) {
    const [taken] = await sql`SELECT 1 FROM users WHERE lower(email) = lower(${email}) AND id <> ${exceptId ?? 0}`;
    if (taken) errors.add('email', 'has already been taken');
  }
  errors.throwIfAny(409);
}

export async function register(input: Record<string, unknown>): Promise<UserRow> {
  const username = field(input, 'username');
  const email = field(input, 'email');
  const password = field(input, 'password');
  const errors = new Validation();
  if (blank(username)) errors.add('username', "can't be blank");
  if (blank(email)) errors.add('email', "can't be blank");
  else if (!EMAIL.test(email!.trim())) errors.add('email', 'is invalid');
  if (blank(password)) errors.add('password', "can't be blank");
  else if (password!.length < MIN_PASSWORD)
    errors.add('password', `is too short (minimum is ${MIN_PASSWORD} characters)`);
  errors.throwIfAny();

  await assertUnique(username!.trim(), email!.trim());
  const sql = await db();
  const [user] = await sql<UserRow[]>`
    INSERT INTO users (username, email, password_hash)
    VALUES (${username!.trim()}, ${email!.trim()}, ${await hashPassword(password!)})
    RETURNING *`;
  return user!;
}

export async function login(input: Record<string, unknown>): Promise<UserRow> {
  const email = field(input, 'email');
  const password = field(input, 'password');
  const errors = new Validation();
  if (blank(email)) errors.add('email', "can't be blank");
  else if (!EMAIL.test(email!.trim())) errors.add('email', 'is invalid');
  if (blank(password)) errors.add('password', "can't be blank");
  errors.throwIfAny();

  const sql = await db();
  const [user] = await sql<UserRow[]>`SELECT * FROM users WHERE lower(email) = lower(${email!.trim()})`;
  if (!user || !(await Bun.password.verify(password!, user.passwordHash))) {
    throw ApiError.of(401, 'credentials', 'invalid');
  }
  return user;
}

export async function updateUser(id: number, input: Record<string, unknown>): Promise<UserRow> {
  const current = await findUserById(id);
  if (!current) throw ApiError.of(401, 'token', 'is invalid');
  const username = field(input, 'username');
  const email = field(input, 'email');
  const password = field(input, 'password');
  const errors = new Validation();
  if (username !== undefined && blank(username)) errors.add('username', "can't be blank");
  if (email !== undefined) {
    if (blank(email)) errors.add('email', "can't be blank");
    else if (!EMAIL.test(email!.trim())) errors.add('email', 'is invalid');
  }
  if (password !== undefined) {
    if (blank(password)) errors.add('password', "can't be blank");
    else if (password!.length < MIN_PASSWORD)
      errors.add('password', `is too short (minimum is ${MIN_PASSWORD} characters)`);
  }
  errors.throwIfAny();

  const next = {
    username: username?.trim() ?? current.username,
    email: email?.trim() ?? current.email,
    bio: 'bio' in input ? emptyToNull(field(input, 'bio')) : current.bio,
    image: 'image' in input ? emptyToNull(field(input, 'image')) : current.image,
    passwordHash: password ? await hashPassword(password) : current.passwordHash,
  };
  await assertUnique(
    next.username !== current.username ? next.username : undefined,
    next.email !== current.email ? next.email : undefined,
    id,
  );
  const sql = await db();
  const [user] = await sql<UserRow[]>`
    UPDATE users SET username = ${next.username}, email = ${next.email}, bio = ${next.bio},
      image = ${next.image}, password_hash = ${next.passwordHash}
    WHERE id = ${id} RETURNING *`;
  return user!;
}

export async function getProfile(username: string, viewerId?: number): Promise<Profile & { id: number }> {
  const sql = await db();
  const [row] = await sql<(Profile & { id: number })[]>`
    SELECT u.id, u.username, u.bio, u.image,
      EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ${viewerId ?? 0} AND f.followee_id = u.id) AS following
    FROM users u WHERE u.username = ${username}`;
  if (!row) throw notFound('profile');
  return row;
}

export async function setFollowing(viewerId: number, username: string, follow: boolean): Promise<Profile> {
  const profile = await getProfile(username, viewerId);
  const sql = await db();
  if (follow && profile.id !== viewerId) {
    await sql`INSERT INTO follows (follower_id, followee_id) VALUES (${viewerId}, ${profile.id}) ON CONFLICT DO NOTHING`;
  } else if (!follow) {
    await sql`DELETE FROM follows WHERE follower_id = ${viewerId} AND followee_id = ${profile.id}`;
  }
  return {
    username: profile.username,
    bio: profile.bio,
    image: profile.image,
    following: follow && profile.id !== viewerId,
  };
}

export const toProfile = ({ username, bio, image, following }: Profile): Profile => ({
  username,
  bio,
  image,
  following,
});
