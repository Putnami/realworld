import "server-only";
import { prisma } from "../db";
import { forbidden, notFound } from "../errors";
import { Checker } from "../validation";
import { findArticleId } from "./articles";
import { toProfileDto, type ProfileDto } from "./profiles";

export type CommentDto = {
  id: number;
  createdAt: string;
  updatedAt: string;
  body: string;
  author: ProfileDto;
};

function include(viewerId: number | null) {
  return {
    author: {
      include: { followers: { where: { followerId: viewerId ?? -1 }, select: { followerId: true } } },
    },
  } as const;
}

type Loaded = {
  id: number;
  createdAt: Date;
  updatedAt: Date;
  body: string;
  author: { username: string; bio: string | null; image: string | null; followers: unknown[] };
};

const toDto = (c: Loaded): CommentDto => ({
  id: c.id,
  createdAt: c.createdAt.toISOString(),
  updatedAt: c.updatedAt.toISOString(),
  body: c.body,
  author: toProfileDto(c.author, c.author.followers.length > 0),
});

export async function listComments(slug: string, viewerId: number | null): Promise<CommentDto[]> {
  const articleId = await findArticleId(slug);
  const rows = await prisma.comment.findMany({
    where: { articleId },
    include: include(viewerId),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return rows.map(toDto);
}

export async function addComment(slug: string, input: Record<string, unknown>, authorId: number): Promise<CommentDto> {
  const articleId = await findArticleId(slug);
  const c = new Checker();
  const body = c.required("body", input.body);
  c.done();
  const row = await prisma.comment.create({ data: { body, articleId, authorId }, include: include(authorId) });
  return toDto(row);
}

export async function deleteComment(slug: string, id: number, userId: number): Promise<void> {
  const articleId = await findArticleId(slug);
  const comment = Number.isSafeInteger(id)
    ? await prisma.comment.findFirst({ where: { id, articleId }, select: { authorId: true } })
    : null;
  if (!comment) throw notFound("comment");
  if (comment.authorId !== userId) throw forbidden("comment");
  await prisma.comment.delete({ where: { id } });
}
