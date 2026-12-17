import "server-only";
import { randomBytes } from "node:crypto";
import { prisma } from "./db";
import type { Prisma } from "@/app/generated/prisma/client";
import { forbidden, notFound } from "./errors";
import type { ProfileDto } from "./users";
import { addError, has, requiredString, tagList, throwIfErrors, wrapper, BLANK, type Errors } from "./validation";

export type ArticleDto = {
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: string[];
  createdAt: string;
  updatedAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: ProfileDto;
};
export type ArticlePreviewDto = Omit<ArticleDto, "body">;
export type ArticleList = { articles: ArticlePreviewDto[]; articlesCount: number };
export type CommentDto = { id: number; createdAt: string; updatedAt: string; body: string; author: ProfileDto };
export type ListFilters = { tag?: string; author?: string; favorited?: string; limit: number; offset: number };

const NONE = -1;

const authorInclude = (viewerId: number | null) =>
  ({
    select: {
      username: true,
      bio: true,
      image: true,
      followers: { where: { followerId: viewerId ?? NONE }, select: { followerId: true } },
    },
  }) as const;

const articleInclude = (viewerId: number | null) =>
  ({
    author: authorInclude(viewerId),
    favorites: { where: { userId: viewerId ?? NONE }, select: { userId: true } },
    _count: { select: { favorites: true } },
  }) as const;

type AuthorRow = { username: string; bio: string | null; image: string | null; followers: { followerId: number }[] };
type ArticleRow = Prisma.ArticleGetPayload<{ include: ReturnType<typeof articleInclude> }>;

const toProfile = (a: AuthorRow): ProfileDto => ({
  username: a.username,
  bio: a.bio,
  image: a.image,
  following: a.followers.length > 0,
});

function toArticle(row: ArticleRow): ArticleDto {
  return {
    slug: row.slug,
    title: row.title,
    description: row.description,
    body: row.body,
    tagList: row.tagList,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    favorited: row.favorites.length > 0,
    favoritesCount: row._count.favorites,
    author: toProfile(row.author),
  };
}

function toPreview(row: ArticleRow): ArticlePreviewDto {
  const { slug, title, description, tagList, createdAt, updatedAt, favorited, favoritesCount, author } = toArticle(row);
  return { slug, title, description, tagList, createdAt, updatedAt, favorited, favoritesCount, author };
}

async function listWhere(where: Prisma.ArticleWhereInput, viewerId: number | null, limit: number, offset: number) {
  const [rows, articlesCount] = await prisma.$transaction([
    prisma.article.findMany({
      where,
      include: articleInclude(viewerId),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
      skip: offset,
    }),
    prisma.article.count({ where }),
  ]);
  return { articles: rows.map(toPreview), articlesCount };
}

export function listArticles(filters: ListFilters, viewerId: number | null): Promise<ArticleList> {
  const where: Prisma.ArticleWhereInput = {};
  if (filters.tag) where.tagList = { has: filters.tag };
  if (filters.author) where.author = { username: filters.author };
  if (filters.favorited) where.favorites = { some: { user: { username: filters.favorited } } };
  return listWhere(where, viewerId, filters.limit, filters.offset);
}

export function feedArticles(viewerId: number, limit: number, offset: number): Promise<ArticleList> {
  return listWhere({ author: { followers: { some: { followerId: viewerId } } } }, viewerId, limit, offset);
}

export async function getArticle(slug: string, viewerId: number | null): Promise<ArticleDto> {
  const row = await prisma.article.findUnique({ where: { slug }, include: articleInclude(viewerId) });
  if (!row) throw notFound("article");
  return toArticle(row);
}

function slugify(title: string): string {
  const base = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${base || "article"}-${randomBytes(4).toString("hex")}`;
}

export async function createArticle(authorId: number, body: unknown): Promise<ArticleDto> {
  const input = wrapper(body, "article");
  const errors: Errors = {};
  const title = requiredString(input, "title", errors).trim();
  const description = requiredString(input, "description", errors).trim();
  const text = requiredString(input, "body", errors);
  const tags = has(input, "tagList") && input.tagList !== undefined ? tagList(input.tagList, errors) : [];
  throwIfErrors(errors);

  const row = await prisma.article.create({
    data: { slug: slugify(title), title, description, body: text, tagList: tags, authorId },
    include: articleInclude(authorId),
  });
  return toArticle(row);
}

async function findOwned(slug: string, userId: number) {
  const article = await prisma.article.findUnique({ where: { slug }, select: { id: true, authorId: true } });
  if (!article) throw notFound("article");
  if (article.authorId !== userId) throw forbidden("article");
  return article;
}

export async function updateArticle(slug: string, userId: number, body: unknown): Promise<ArticleDto> {
  const input = wrapper(body, "article");
  const errors: Errors = {};
  const data: Prisma.ArticleUpdateInput = {};
  if (has(input, "title")) data.title = requiredString(input, "title", errors).trim();
  if (has(input, "description")) data.description = requiredString(input, "description", errors).trim();
  if (has(input, "body")) data.body = requiredString(input, "body", errors);
  if (has(input, "tagList")) data.tagList = tagList(input.tagList, errors);
  if (Object.keys(input).length === 0) addError(errors, "article", BLANK);
  throwIfErrors(errors);

  const article = await findOwned(slug, userId);
  const row = await prisma.article.update({
    where: { id: article.id },
    data: { ...data, updatedAt: new Date() },
    include: articleInclude(userId),
  });
  return toArticle(row);
}

export async function deleteArticle(slug: string, userId: number): Promise<void> {
  const article = await findOwned(slug, userId);
  await prisma.article.delete({ where: { id: article.id } });
}

export async function setFavorite(slug: string, userId: number, favorite: boolean): Promise<ArticleDto> {
  const article = await prisma.article.findUnique({ where: { slug }, select: { id: true } });
  if (!article) throw notFound("article");
  if (favorite) {
    await prisma.favorite.upsert({
      where: { userId_articleId: { userId, articleId: article.id } },
      create: { userId, articleId: article.id },
      update: {},
    });
  } else {
    await prisma.favorite.deleteMany({ where: { userId, articleId: article.id } });
  }
  return getArticle(slug, userId);
}

export async function listTags(): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ tag: string }[]>`
    SELECT tag FROM articles, unnest(tag_list) AS tag
    GROUP BY tag ORDER BY count(*) DESC, tag ASC`;
  return rows.map((r) => r.tag);
}

// Comments

const commentInclude = (viewerId: number | null) => ({ author: authorInclude(viewerId) }) as const;
type CommentRow = Prisma.CommentGetPayload<{ include: ReturnType<typeof commentInclude> }>;

const toComment = (row: CommentRow): CommentDto => ({
  id: row.id,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
  body: row.body,
  author: toProfile(row.author),
});

async function articleId(slug: string): Promise<number> {
  const article = await prisma.article.findUnique({ where: { slug }, select: { id: true } });
  if (!article) throw notFound("article");
  return article.id;
}

export async function listComments(slug: string, viewerId: number | null): Promise<CommentDto[]> {
  const id = await articleId(slug);
  const rows = await prisma.comment.findMany({
    where: { articleId: id },
    include: commentInclude(viewerId),
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return rows.map(toComment);
}

export async function addComment(slug: string, authorId: number, body: unknown): Promise<CommentDto> {
  const input = wrapper(body, "comment");
  const errors: Errors = {};
  const text = requiredString(input, "body", errors);
  throwIfErrors(errors);
  const id = await articleId(slug);
  const row = await prisma.comment.create({
    data: { body: text, articleId: id, authorId },
    include: commentInclude(authorId),
  });
  return toComment(row);
}

export async function deleteComment(slug: string, commentId: string | number, userId: number): Promise<void> {
  const id = await articleId(slug);
  const cid = Number(commentId);
  const comment = Number.isInteger(cid) && cid > 0 && cid <= 2147483647
    ? await prisma.comment.findFirst({ where: { id: cid, articleId: id }, select: { id: true, authorId: true } })
    : null;
  if (!comment) throw notFound("comment");
  if (comment.authorId !== userId) throw forbidden("comment");
  await prisma.comment.delete({ where: { id: comment.id } });
}

// Bookmarks: private "read later" marks; they never change the article object.

export type BookmarkDto = { slug: string; createdAt: string };

export async function addBookmark(slug: string, userId: number): Promise<BookmarkDto> {
  const id = await articleId(slug);
  const bookmark = await prisma.bookmark.upsert({
    where: { userId_articleId: { userId, articleId: id } },
    create: { userId, articleId: id },
    update: {},
  });
  return { slug, createdAt: bookmark.createdAt.toISOString() };
}

export async function removeBookmark(slug: string, userId: number): Promise<void> {
  const id = await articleId(slug);
  await prisma.bookmark.deleteMany({ where: { userId, articleId: id } });
}

export async function isBookmarked(slug: string, userId: number): Promise<boolean> {
  const count = await prisma.bookmark.count({ where: { userId, article: { slug } } });
  return count > 0;
}

/** The user's bookmarked articles, newest bookmark first, in the list shape of GET /api/articles. */
export async function listBookmarks(userId: number, limit: number, offset: number): Promise<ArticleList> {
  const [rows, articlesCount] = await prisma.$transaction([
    prisma.bookmark.findMany({
      where: { userId },
      include: { article: { include: articleInclude(userId) } },
      orderBy: { id: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.bookmark.count({ where: { userId } }),
  ]);
  return { articles: rows.map((row) => toPreview(row.article)), articlesCount };
}
