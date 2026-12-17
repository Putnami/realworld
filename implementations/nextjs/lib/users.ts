import "server-only";
import { prisma } from "./db";
import { hashPassword, signToken, verifyPassword } from "./auth";
import { ApiError, conflict, notFound } from "./errors";
import {
  BLANK,
  addError,
  checkEmail,
  checkPassword,
  has,
  nullableString,
  requiredString,
  throwIfErrors,
  wrapper,
  type Errors,
} from "./validation";

export type UserRecord = { id: number; username: string; email: string; bio: string | null; image: string | null };
export type UserDto = { email: string; token: string; username: string; bio: string | null; image: string | null };
export type ProfileDto = { username: string; bio: string | null; image: string | null; following: boolean };

const userSelect = { id: true, username: true, email: true, bio: true, image: true } as const;

export async function toUserDto(user: UserRecord, token?: string): Promise<UserDto> {
  return {
    email: user.email,
    token: token ?? (await signToken(user.id)),
    username: user.username,
    bio: user.bio,
    image: user.image,
  };
}

export async function findUserById(id: number): Promise<UserRecord | null> {
  return prisma.user.findUnique({ where: { id }, select: userSelect });
}

async function assertUnique(username: string | undefined, email: string | undefined, exceptId?: number) {
  const not = exceptId ? { NOT: { id: exceptId } } : {};
  if (username && (await prisma.user.findFirst({ where: { username, ...not }, select: { id: true } }))) {
    throw conflict("username");
  }
  if (email && (await prisma.user.findFirst({ where: { email, ...not }, select: { id: true } }))) {
    throw conflict("email");
  }
}

export async function register(body: unknown): Promise<{ user: UserRecord; token: string }> {
  const input = wrapper(body, "user");
  const errors: Errors = {};
  const username = requiredString(input, "username", errors).trim();
  const email = requiredString(input, "email", errors).trim();
  const password = requiredString(input, "password", errors);
  checkEmail(email, errors);
  checkPassword(password, errors);
  throwIfErrors(errors);

  await assertUnique(username, email);
  const user = await prisma.user.create({
    data: { username, email, passwordHash: await hashPassword(password) },
    select: userSelect,
  });
  return { user, token: await signToken(user.id) };
}

export async function login(body: unknown): Promise<{ user: UserRecord; token: string }> {
  const input = wrapper(body, "user");
  const errors: Errors = {};
  const email = requiredString(input, "email", errors).trim();
  const password = requiredString(input, "password", errors);
  checkEmail(email, errors);
  throwIfErrors(errors);

  const found = await prisma.user.findUnique({ where: { email } });
  if (!found || !(await verifyPassword(password, found.passwordHash))) {
    throw new ApiError(401, { credentials: ["invalid"] });
  }
  const user: UserRecord = {
    id: found.id,
    username: found.username,
    email: found.email,
    bio: found.bio,
    image: found.image,
  };
  return { user, token: await signToken(user.id) };
}

export async function updateUser(userId: number, body: unknown): Promise<UserRecord> {
  const input = wrapper(body, "user");
  const errors: Errors = {};
  const data: { username?: string; email?: string; passwordHash?: string; bio?: string | null; image?: string | null } =
    {};

  if (has(input, "username")) data.username = requiredString(input, "username", errors).trim();
  if (has(input, "email")) {
    data.email = requiredString(input, "email", errors).trim();
    checkEmail(data.email, errors);
  }
  let password: string | undefined;
  if (has(input, "password")) {
    password = requiredString(input, "password", errors);
    checkPassword(password, errors);
  }
  if (has(input, "bio")) data.bio = nullableString(input, "bio", errors);
  if (has(input, "image")) data.image = nullableString(input, "image", errors);
  if (Object.keys(input).length === 0) addError(errors, "user", BLANK);
  throwIfErrors(errors);

  await assertUnique(data.username, data.email, userId);
  if (password !== undefined) data.passwordHash = await hashPassword(password);
  return prisma.user.update({ where: { id: userId }, data, select: userSelect });
}

export async function getProfile(username: string, viewerId: number | null): Promise<ProfileDto> {
  const user = await prisma.user.findUnique({
    where: { username },
    select: { ...userSelect, followers: { where: { followerId: viewerId ?? -1 }, select: { followerId: true } } },
  });
  if (!user) throw notFound("profile");
  return { username: user.username, bio: user.bio, image: user.image, following: user.followers.length > 0 };
}

export async function setFollowing(username: string, viewerId: number, follow: boolean): Promise<ProfileDto> {
  const target = await prisma.user.findUnique({ where: { username }, select: userSelect });
  if (!target) throw notFound("profile");
  if (follow) {
    if (target.id !== viewerId) {
      await prisma.follow.upsert({
        where: { followerId_followingId: { followerId: viewerId, followingId: target.id } },
        create: { followerId: viewerId, followingId: target.id },
        update: {},
      });
    }
  } else {
    await prisma.follow.deleteMany({ where: { followerId: viewerId, followingId: target.id } });
  }
  return getProfile(username, viewerId);
}
