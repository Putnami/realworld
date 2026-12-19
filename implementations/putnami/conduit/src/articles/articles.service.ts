import { AppError, blank, forbidden, notFound } from '../lib/errors';
import type { ArticleFilter, ArticleRecord, ArticlesRepository } from './articles.table';

export interface Author {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

export interface Article {
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: string[];
  createdAt: string;
  updatedAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: Author;
}

export type ArticlePreview = Omit<Article, 'body'>;

/** Fields a client sends to create or update an article; any of them may be absent or of the wrong type. */
export type ArticleInput = Record<string, unknown>;

function toArticle(row: ArticleRecord): Article {
  return {
    slug: row.slug,
    title: row.title,
    description: row.description,
    body: row.body,
    tagList: row.tagList,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
    favorited: row.favorited,
    favoritesCount: row.favoritesCount,
    author: {
      username: row.authorUsername,
      bio: row.authorBio,
      image: row.authorImage,
      following: row.authorFollowing,
    },
  };
}

function toPreview(row: ArticleRecord): ArticlePreview {
  const { body: _body, ...preview } = toArticle(row);
  return preview;
}

export function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'article'}-${crypto.randomUUID().slice(0, 8)}`;
}

function text(input: ArticleInput, field: string): string {
  const value = input[field];
  if (typeof value !== 'string' || value.trim() === '') throw blank(field);
  return value;
}

function tags(value: unknown): string[] {
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== 'string')) {
    throw new AppError(422, 'tagList', 'must be an array of strings');
  }
  const cleaned = (value as string[]).map((tag) => tag.trim()).filter((tag) => tag !== '');
  return [...new Set(cleaned)];
}

const MAX_LIMIT = 100;

function page(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : fallback;
}

/** The articles domain: articles, their tags and favorites. */
export class ArticleService {
  constructor(private readonly articles: ArticlesRepository) {}

  async list(
    query: { tag?: string; author?: string; favorited?: string; limit?: unknown; offset?: unknown },
    viewerId?: number,
  ): Promise<{ articles: ArticlePreview[]; articlesCount: number }> {
    const filter: ArticleFilter = {
      limit: Math.min(page(query.limit, 20), MAX_LIMIT),
      offset: page(query.offset, 0),
    };
    if (query.tag) filter.tag = query.tag;
    if (query.author) filter.author = query.author;
    if (query.favorited) filter.favorited = query.favorited;
    const { rows, count } = await this.articles.list(filter, viewerId);
    return { articles: rows.map(toPreview), articlesCount: count };
  }

  async feed(viewerId: number, query: { limit?: unknown; offset?: unknown }) {
    const { rows, count } = await this.articles.list(
      { feedOf: viewerId, limit: Math.min(page(query.limit, 20), MAX_LIMIT), offset: page(query.offset, 0) },
      viewerId,
    );
    return { articles: rows.map(toPreview), articlesCount: count };
  }

  /** The articles this user bookmarked, newest bookmark first. */
  async bookmarked(userId: number, query: { limit?: unknown; offset?: unknown }) {
    const { rows, count } = await this.articles.list(
      { bookmarkedBy: userId, limit: Math.min(page(query.limit, 20), MAX_LIMIT), offset: page(query.offset, 0) },
      userId,
    );
    return { articles: rows.map(toPreview), articlesCount: count };
  }

  private async record(slug: string, viewerId?: number): Promise<ArticleRecord> {
    const { rows } = await this.articles.list({ slug, limit: 1 }, viewerId);
    const row = rows[0];
    if (!row) throw notFound('article');
    return row;
  }

  async get(slug: string, viewerId?: number): Promise<Article> {
    return toArticle(await this.record(slug, viewerId));
  }

  async create(authorId: number, input: ArticleInput): Promise<Article> {
    const title = text(input, 'title').trim();
    const description = text(input, 'description');
    const body = text(input, 'body');
    const tagList = input['tagList'] === undefined ? [] : tags(input['tagList']);
    const row = await this.articles.insert({ slug: slugify(title), title, description, body, authorId });
    await this.articles.replaceTags(row.id, tagList);
    return this.get(row.slug, authorId);
  }

  /** The article of this slug, when this user wrote it. */
  private async owned(slug: string, userId: number) {
    const row = await this.articles.findOne({ slug });
    if (!row) throw notFound('article');
    if (row.authorId !== userId) throw forbidden('article');
    return row;
  }

  async update(slug: string, userId: number, input: ArticleInput): Promise<Article> {
    const row = await this.owned(slug, userId);
    const changes: { slug?: string; title?: string; description?: string; body?: string } = {};
    if (input['title'] !== undefined) {
      const title = text(input, 'title').trim();
      if (title !== row.title) {
        changes.title = title;
        changes.slug = slugify(title);
      }
    }
    if (input['description'] !== undefined) changes.description = text(input, 'description');
    if (input['body'] !== undefined) changes.body = text(input, 'body');
    const tagList = 'tagList' in input ? tags(input['tagList']) : undefined;
    await this.articles.update(row.id, changes);
    if (tagList) await this.articles.replaceTags(row.id, tagList);
    return this.get(changes.slug ?? row.slug, userId);
  }

  async remove(slug: string, userId: number): Promise<void> {
    const row = await this.owned(slug, userId);
    await this.articles.remove(row.id);
  }

  async favorite(slug: string, userId: number, on: boolean): Promise<Article> {
    const row = await this.articles.findOne({ slug });
    if (!row) throw notFound('article');
    await this.articles.favorite(userId, row.id, on);
    return this.get(slug, userId);
  }

  /** The id of the article of this slug, for the comments domain. */
  async idOf(slug: string): Promise<number> {
    const row = await this.articles.findOne({ slug });
    if (!row) throw notFound('article');
    return row.id;
  }

  tags(limit?: number): Promise<string[]> {
    return this.articles.tags(limit);
  }
}
