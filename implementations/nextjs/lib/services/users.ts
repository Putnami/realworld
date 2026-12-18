import "server-only";
import { prisma } from "../db";
import { checkPassword, hashPassword, signToken } from "../auth";
import { AppError, conflict, notFound, unauthorized } from "../errors";
import { Checker } from "../validation";
import type { User } from "@/generated/prisma/client";

export type UserDto = {
  email: string;
  token: string;
  username: string;
  bio: string | null;
  image: string | null;
};

const MIN_PASSWORD = 8;

export async function toUserDto(user: User): Promise<UserDto> {
  return {
    email: user.email,
    token: await signToken(user.id),
    username: user.username,
    bio: user.bio,
    image: user.image,
  };
}

async function assertUnique(username: string | undefined, email: string | undefined, exceptId?: number) {
  const errors: Record<string, string[]> = {};
  if (username !== undefined) {
    const u = await prisma.user.findUnique({ where: { username } });
    if (u && u.id !== exceptId) errors.username = ["has already been taken"];
  }
  if (email !== undefined) {
    const u = await prisma.user.findUnique({ where: { email } });
    if (u && u.id !== exceptId) errors.email = ["has already been taken"];
  }
  if (Object.keys(errors).length > 0) throw conflict(errors);
}

export async function register(input: Record<string, unknown>): Promise<User> {
  const c = new Checker();
  const username = c.required("username", input.username).trim();
  const email = c.required("email", input.email).trim();
  const password = c.required("password", input.password);
  c.email("email", email);
  c.done();
  await assertUnique(username, email);
  try {
    return await prisma.user.create({
      data: { username, email, passwordHash: await hashPassword(password) },
    });
  } catch (err) {
    // Race with a concurrent registration
    if ((err as { code?: string }).code === "P2002") await assertUnique(username, email);
    throw err;
  }
}

export async function login(input: Record<string, unknown>): Promise<User> {
  const c = new Checker();
  const email = c.required("email", input.email).trim();
  const password = c.required("password", input.password);
  c.email("email", email);
  c.done();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await checkPassword(password, user.passwordHash))) {
    throw new AppError(401, { credentials: ["invalid"] });
  }
  return user;
}

export async function getUserById(id: number): Promise<User> {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw unauthorized("is invalid");
  return user;
}

/** Empty strings clear a nullable field. */
function nullable(c: Checker, field: string, value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") {
    c.add(field, "is invalid");
    return undefined;
  }
  return value.trim() === "" ? null : value;
}

export async function updateUser(id: number, input: Record<string, unknown>): Promise<User> {
  const c = new Checker();
  const username = c.optional("username", input.username)?.trim();
  const email = c.optional("email", input.email)?.trim();
  if (email !== undefined) c.email("email", email);
  let password: string | undefined;
  if (input.password !== undefined) {
    password = c.required("password", input.password);
    if (password && password.length < MIN_PASSWORD) {
      c.add("password", `is too short (minimum is ${MIN_PASSWORD} characters)`);
    }
  }
  const bio = nullable(c, "bio", input.bio);
  const image = nullable(c, "image", input.image);
  c.done();
  await assertUnique(username, email, id);
  const exists = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!exists) throw notFound("user");
  return prisma.user.update({
    where: { id },
    data: {
      username,
      email,
      bio,
      image,
      passwordHash: password ? await hashPassword(password) : undefined,
    },
  });
}
