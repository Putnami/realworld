import { DomainError, type Page, type PageRequest } from 'kernel';
import type { Profile, ProfileService } from 'profiles';
import type { ArticleRecord, ArticlesRepository } from './articles.repository';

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
  author: Profile;
}

/** An article in a list: everything but the body. */
export type ArticleSummary = Omit<Article, 'body'>;

export interface ArticleInput {
  title?: unknown;
  description?: unknown;
  body?: unknown;
  tagList?: unknown;
}

export interface ArticleFilter {
  tag?: string;
  author?: string;
  favorited?: string;
}

/** What another domain may know of an article: its id and its author. */
export interface ArticleRef {
  id: number;
  authorId: number;
}

type DeletionListener = (articleId: number) => Promise<void> | void;

export class ArticleService {
  private readonly deletionListeners: DeletionListener[] = [];

  constructor(
    private readonly articles: ArticlesRepository,
    private readonly profiles: ProfileService,
  ) {}

  /** Lets another domain clean up what it attached to an article, in the same transaction. */
  onArticleDeleted(listener: DeletionListener): void {
    this.deletionListeners.push(listener);
  }

  async create(authorId: number, input: ArticleInput): Promise<Article> {
    const title = required(input.title, 'title');
    const description = required(input.description, 'description');
    const body = required(input.body, 'body');
    const tags = tagList(input.tagList ?? []);
    const id = await this.articles.insert(
      { slug: await this.freshSlug(title), title, description, body, authorId },
      tags,
    );
    return this.byId(id, authorId);
  }

  async update(userId: number, slug: string, input: ArticleInput): Promise<Article> {
    const ref = await this.resolve(slug);
    if (ref.authorId !== userId) throw DomainError.forbidden('article');
    const fields: { slug?: string; title?: string; description?: string; body?: string } = {};
    if (input.title !== undefined) {
      fields.title = required(input.title, 'title');
      const current = await this.articles.byIds([ref.id]);
      if (current[0]?.title !== fields.title) fields.slug = await this.freshSlug(fields.title);
    }
    if (input.description !== undefined) fields.description = required(input.description, 'description');
    if (input.body !== undefined) fields.body = required(input.body, 'body');
    const tags = 'tagList' in input ? tagList(input.tagList) : undefined;
    await this.articles.patch(ref.id, fields, tags);
    return this.byId(ref.id, userId);
  }

  async delete(userId: number, slug: string): Promise<void> {
    const ref = await this.resolve(slug);
    if (ref.authorId !== userId) throw DomainError.forbidden('article');
    for (const listener of this.deletionListeners) await listener(ref.id);
    await this.articles.remove(ref.id);
  }

  async get(slug: string, viewerId?: number): Promise<Article> {
    const ref = await this.resolve(slug);
    return this.byId(ref.id, viewerId);
  }

  async list(filter: ArticleFilter, page: PageRequest, viewerId?: number): Promise<Page<ArticleSummary>> {
    const query: Parameters<ArticlesRepository['search']>[0] = { ...page };
    if (filter.tag) query.tag = filter.tag;
    if (filter.author) {
      const id = await this.profiles.userIdOf(filter.author);
      if (id === undefined) return { items: [], total: 0 };
      query.authorId = id;
    }
    if (filter.favorited) {
      const id = await this.profiles.userIdOf(filter.favorited);
      if (id === undefined) return { items: [], total: 0 };
      query.favoritedBy = id;
    }
    const { rows, total } = await this.articles.search(query);
    return { items: (await this.present(rows, viewerId)).map(withoutBody), total };
  }

  async feed(viewerId: number, page: PageRequest): Promise<Page<ArticleSummary>> {
    const authorIds = await this.profiles.followedUserIds(viewerId);
    const { rows, total } = await this.articles.search({ ...page, authorIds });
    return { items: (await this.present(rows, viewerId)).map(withoutBody), total };
  }

  async favorite(userId: number, slug: string): Promise<Article> {
    const ref = await this.resolve(slug);
    await this.articles.favorite(userId, ref.id);
    return this.byId(ref.id, userId);
  }

  async unfavorite(userId: number, slug: string): Promise<Article> {
    const ref = await this.resolve(slug);
    await this.articles.unfavorite(userId, ref.id);
    return this.byId(ref.id, userId);
  }

  async tags(): Promise<string[]> {
    return this.articles.tags();
  }

  /** The id and author of the article `slug` names, or a not-found error. */
  async resolve(slug: string): Promise<ArticleRef> {
    const ref = await this.articles.idBySlug(slug);
    if (!ref) throw DomainError.notFound('article');
    return ref;
  }

  /** Several articles by id, in the given order, as `viewerId` sees them. */
  async byIds(ids: number[], viewerId?: number): Promise<ArticleSummary[]> {
    const rows = await this.articles.byIds(ids);
    const byId = new Map(rows.map((row) => [row.id, row]));
    const ordered = ids.map((id) => byId.get(id)).filter((row): row is ArticleRecord => row !== undefined);
    return (await this.present(ordered, viewerId)).map(withoutBody);
  }

  private async byId(id: number, viewerId?: number): Promise<Article> {
    const [row] = await this.articles.byIds([id]);
    if (!row) throw DomainError.notFound('article');
    const [article] = await this.present([row], viewerId);
    return article as Article;
  }

  private async present(rows: ArticleRecord[], viewerId?: number): Promise<Article[]> {
    const authors = await this.profiles.byUserIds(
      rows.map((row) => row.authorId),
      viewerId,
    );
    const favorited = viewerId
      ? await this.articles.favoritedAmong(
          viewerId,
          rows.map((row) => row.id),
        )
      : new Set<number>();
    return rows.map((row) => ({
      slug: row.slug,
      title: row.title,
      description: row.description,
      body: row.body,
      tagList: row.tagList ?? [],
      createdAt: iso(row.createdAt),
      updatedAt: iso(row.updatedAt),
      favorited: favorited.has(row.id),
      favoritesCount: row.favoritesCount,
      author: authors.get(row.authorId) ?? { username: 'unknown', bio: null, image: null, following: false },
    }));
  }

  private async freshSlug(title: string): Promise<string> {
    const base =
      title
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60) || 'article';
    for (;;) {
      const slug = `${base}-${Math.random().toString(36).slice(2, 8)}`;
      if (!(await this.articles.slugExists(slug))) return slug;
    }
  }
}

function withoutBody(article: Article): ArticleSummary {
  const { body: _body, ...summary } = article;
  return summary;
}

function iso(value: Date | string): string {
  return (value instanceof Date ? value : new Date(value)).toISOString();
}

function required(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw DomainError.blank(field);
  return value;
}

function tagList(value: unknown): string[] {
  if (!Array.isArray(value)) throw DomainError.invalid('tagList', 'must be an array');
  const tags: string[] = [];
  for (const tag of value) {
    if (typeof tag !== 'string') throw DomainError.invalid('tagList', 'must be strings');
    const trimmed = tag.trim();
    if (trimmed && !tags.includes(trimmed)) tags.push(trimmed);
  }
  return tags;
}
