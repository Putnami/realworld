import "server-only";
import { prisma } from "../db";
import { notFound } from "../errors";
import type { User } from "@/generated/prisma/client";

export type ProfileDto = {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
};

export const toProfileDto = (user: Pick<User, "username" | "bio" | "image">, following: boolean): ProfileDto => ({
  username: user.username,
  bio: user.bio,
  image: user.image,
  following,
});

async function findByUsername(username: string): Promise<User> {
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) throw notFound("profile");
  return user;
}

async function isFollowing(viewerId: number | null, userId: number): Promise<boolean> {
  if (viewerId === null) return false;
  const row = await prisma.follow.findUnique({
    where: { followerId_followingId: { followerId: viewerId, followingId: userId } },
  });
  return row !== null;
}

export async function getProfile(username: string, viewerId: number | null): Promise<ProfileDto> {
  const user = await findByUsername(username);
  return toProfileDto(user, await isFollowing(viewerId, user.id));
}

export async function follow(username: string, viewerId: number): Promise<ProfileDto> {
  const user = await findByUsername(username);
  if (user.id !== viewerId) {
    await prisma.follow.upsert({
      where: { followerId_followingId: { followerId: viewerId, followingId: user.id } },
      create: { followerId: viewerId, followingId: user.id },
      update: {},
    });
  }
  return toProfileDto(user, user.id !== viewerId);
}

export async function unfollow(username: string, viewerId: number): Promise<ProfileDto> {
  const user = await findByUsername(username);
  await prisma.follow.deleteMany({ where: { followerId: viewerId, followingId: user.id } });
  return toProfileDto(user, false);
}
