import "server-only";
import { randomBytes } from "node:crypto";
import { prisma } from "../db";
import { forbidden, notFound } from "../errors";
import { Checker } from "../validation";
import { toProfileDto, type ProfileDto } from "./profiles";
import type { Prisma } from "@/generated/prisma/client";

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

export type ListFilters = {
  tag?: string;
  author?: string;
  favorited?: string;
  limit?: number;
  offset?: number;
};

function articleInclude(viewerId: number | null) {
  return {
    author: {
      include: {
        followers: { where: { followerId: viewerId ?? -1 }, select: { followerId: true } },
      },
    },
    tags: { include: { tag: true }, orderBy: { position: "asc" } },
    favorites: { where: { userId: viewerId ?? -1 }, select: { userId: true } },
    _count: { select: { favorites: true } },
  } satisfies Prisma.ArticleInclude;
}

type LoadedArticle = Prisma.ArticleGetPayload<{ include: ReturnType<typeof articleInclude> }>;

function toArticleDto(a: LoadedArticle): ArticleDto {
  return {
    slug: a.slug,
    title: a.title,
    description: a.description,
    body: a.body,
    tagList: a.tags.map((t) => t.tag.name),
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
    favorited: a.favorites.length > 0,
    favoritesCount: a._count.favorites,
    author: toProfileDto(a.author, a.author.followers.length > 0),
  };
}

function toPreviewDto(a: LoadedArticle): ArticlePreviewDto {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { body, ...preview } = toArticleDto(a);
  return preview;
}

function clampInt(value: number | undefined, fallback: number, max: number): number {
  if (value === undefined || !Number.isFinite(value) || value < 0) return fallback;
  return Math.min(Math.floor(value), max);
}

async function list(where: Prisma.ArticleWhereInput, viewerId: number | null, f: ListFilters): Promise<ArticleList> {
  const take = clampInt(f.limit, 20, 100);
  const skip = clampInt(f.offset, 0, Number.MAX_SAFE_INTEGER);
  const [rows, articlesCount] = await Promise.all([
    prisma.article.findMany({
      where,
      include: articleInclude(viewerId),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take,
      skip,
    }),
    prisma.article.count({ where }),
  ]);
  return { articles: rows.map(toPreviewDto), articlesCount };
}

export function listArticles(f: ListFilters, viewerId: number | null): Promise<ArticleList> {
  const where: Prisma.ArticleWhereInput = {};
  if (f.tag) where.tags = { some: { tag: { name: f.tag } } };
  if (f.author) where.author = { username: f.author };
  if (f.favorited) where.favorites = { some: { user: { username: f.favorited } } };
  return list(where, viewerId, f);
}

export function feedArticles(f: ListFilters, viewerId: number): Promise<ArticleList> {
  return list({ author: { followers: { some: { followerId: viewerId } } } }, viewerId, f);
}

async function load(slug: string, viewerId: number | null): Promise<LoadedArticle> {
  const article = await prisma.article.findUnique({ where: { slug }, include: articleInclude(viewerId) });
  if (!article) throw notFound("article");
  return article;
}

export async function getArticle(slug: string, viewerId: number | null): Promise<ArticleDto> {
  return toArticleDto(await load(slug, viewerId));
}

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "article"}-${randomBytes(4).toString("hex")}`;
}

function readTagList(c: Checker, value: unknown): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.some((t) => typeof t !== "string")) {
    c.add("tagList", "must be an array of strings");
    return undefined;
  }
  const seen = new Set<string>();
  for (const raw of value as string[]) {
    const tag = raw.trim();
    if (tag) seen.add(tag);
  }
  return [...seen];
}

async function tagConnections(names: string[]) {
  const tags = await Promise.all(
    names.map((name) => prisma.tag.upsert({ where: { name }, create: { name }, update: {} })),
  );
  return tags.map((tag, position) => ({ tagId: tag.id, position }));
}

export async function createArticle(input: Record<string, unknown>, authorId: number): Promise<ArticleDto> {
  const c = new Checker();
  const title = c.required("title", input.title);
  const description = c.required("description", input.description);
  const body = c.required("body", input.body);
  const tagList = readTagList(c, input.tagList) ?? [];
  c.done();
  const created = await prisma.article.create({
    data: {
      slug: slugify(title),
      title,
      description,
      body,
      authorId,
      tags: { create: await tagConnections(tagList) },
    },
  });
  return getArticle(created.slug, authorId);
}

async function loadOwned(slug: string, userId: number) {
  const article = await prisma.article.findUnique({ where: { slug }, select: { id: true, authorId: true } });
  if (!article) throw notFound("article");
  if (article.authorId !== userId) throw forbidden("article");
  return article;
}

export async function updateArticle(slug: string, input: Record<string, unknown>, userId: number): Promise<ArticleDto> {
  const article = await loadOwned(slug, userId);
  const c = new Checker();
  const title = c.optional("title", input.title);
  const description = c.optional("description", input.description);
  const body = c.optional("body", input.body);
  const tagList = readTagList(c, input.tagList);
  if (input.tagList === null) c.add("tagList", "can't be null");
  c.done();
  await prisma.$transaction(async (tx) => {
    if (tagList !== undefined) {
      await tx.articleTag.deleteMany({ where: { articleId: article.id } });
    }
    await tx.article.update({
      where: { id: article.id },
      data: {
        title,
        description,
        body,
        updatedAt: new Date(),
        ...(tagList !== undefined ? { tags: { create: await tagConnections(tagList) } } : {}),
      },
    });
  });
  return getArticle(slug, userId);
}

export async function deleteArticle(slug: string, userId: number): Promise<void> {
  const article = await loadOwned(slug, userId);
  await prisma.article.delete({ where: { id: article.id } });
}

async function articleId(slug: string): Promise<number> {
  const article = await prisma.article.findUnique({ where: { slug }, select: { id: true } });
  if (!article) throw notFound("article");
  return article.id;
}

export async function favorite(slug: string, userId: number): Promise<ArticleDto> {
  const id = await articleId(slug);
  await prisma.favorite.upsert({
    where: { userId_articleId: { userId, articleId: id } },
    create: { userId, articleId: id },
    update: {},
  });
  return getArticle(slug, userId);
}

export async function unfavorite(slug: string, userId: number): Promise<ArticleDto> {
  const id = await articleId(slug);
  await prisma.favorite.deleteMany({ where: { userId, articleId: id } });
  return getArticle(slug, userId);
}

export { articleId as findArticleId };
