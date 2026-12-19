import type { Repository } from '@putnami/database';
import { conduitError, type IdentityService } from 'identity';
import type { Profile, ProfileService } from 'profiles';
import type { ArticleQuery, ArticleRepository } from './article.repository';
import type { ArticleRow, ArticleTagsTable, FavoritesTable } from './articles.table';

/** An article as the RealWorld API answers it. */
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

/** An article in a list: everything but its body. */
export type ArticleSummary = Omit<Article, 'body'>;

export interface ArticlePage {
  articles: ArticleSummary[];
  articlesCount: number;
}

/** What another domain may know of an article: its id, slug and author. */
export interface ArticleRef {
  id: string;
  slug: string;
  authorId: string;
}

export interface ArticleInput {
  title?: unknown;
  description?: unknown;
  body?: unknown;
  tagList?: unknown;
}

export interface ListFilters {
  tag?: string;
  author?: string;
  favorited?: string;
  limit?: number;
  offset?: number;
}

/** Called inside the transaction that deletes an article, before its row goes. */
export type ArticleDeletedListener = (article: ArticleRef) => Promise<void>;

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const blank = (value: unknown): boolean => typeof value !== 'string' || value.trim() === '';

function slugify(title: string): string {
  const base = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return base || 'article';
}

function parseTags(value: unknown): string[] {
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== 'string')) {
    throw conduitError(422, 'tagList', 'must be a list of strings');
  }
  const tags: string[] = [];
  for (const raw of value as string[]) {
    const tag = raw.trim();
    if (tag && !tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

function page(limit: number | undefined, offset: number | undefined): { limit: number; offset: number } {
  const l =
    Number.isFinite(limit) && (limit as number) >= 0 ? Math.min(Math.floor(limit as number), MAX_LIMIT) : DEFAULT_LIMIT;
  const o = Number.isFinite(offset) && (offset as number) >= 0 ? Math.floor(offset as number) : 0;
  return { limit: l, offset: o };
}

/** The articles domain: articles, their tags, favorites and feeds. */
export class ArticleService {
  private readonly deletedListeners: ArticleDeletedListener[] = [];

  constructor(
    private readonly identity: IdentityService,
    private readonly profiles: ProfileService,
    private readonly articles: ArticleRepository,
    private readonly tags: Repository<typeof ArticleTagsTable>,
    private readonly favorites: Repository<typeof FavoritesTable>,
  ) {}

  /** Lets another domain clean up what it keeps about an article when the article is deleted. */
  onArticleDeleted(listener: ArticleDeletedListener): void {
    this.deletedListeners.push(listener);
  }

  async create(authorId: string, input: ArticleInput): Promise<Article> {
    if (blank(input.title)) throw conduitError(422, 'title', "can't be blank");
    if (blank(input.description)) throw conduitError(422, 'description', "can't be blank");
    if (blank(input.body)) throw conduitError(422, 'body', "can't be blank");
    const tagList = input.tagList === undefined ? [] : parseTags(input.tagList);
    const title = String(input.title).trim();
    const now = new Date().toISOString();
    const row = await this.articles.save({
      id: crypto.randomUUID(),
      slug: await this.uniqueSlug(title),
      title,
      description: String(input.description).trim(),
      body: String(input.body),
      authorId,
      createdAt: now,
      updatedAt: now,
    });
    await this.replaceTags(row.id, tagList);
    return this.toArticle(row, authorId);
  }

  async update(userId: string, slug: string, input: ArticleInput): Promise<Article> {
    const row = await this.requireRow(slug);
    if (row.authorId !== userId) throw conduitError(403, 'article', 'forbidden');
    const next: ArticleRow = { ...row };
    for (const field of ['title', 'description', 'body'] as const) {
      if (field in input && input[field] !== undefined) {
        if (blank(input[field])) throw conduitError(422, field, "can't be blank");
        next[field] = field === 'body' ? String(input[field]) : String(input[field]).trim();
      }
    }
    const tagList = 'tagList' in input && input.tagList !== undefined ? parseTags(input.tagList) : undefined;
    if (next.title !== row.title) next.slug = await this.uniqueSlug(next.title, row.id);
    let updatedAt = new Date();
    if (updatedAt.getTime() <= new Date(row.updatedAt).getTime())
      updatedAt = new Date(new Date(row.updatedAt).getTime() + 1);
    next.updatedAt = updatedAt.toISOString();
    const saved = await this.articles.save(next);
    if (tagList) await this.replaceTags(row.id, tagList);
    return this.toArticle(saved, userId);
  }

  async delete(userId: string, slug: string): Promise<void> {
    const row = await this.requireRow(slug);
    if (row.authorId !== userId) throw conduitError(403, 'article', 'forbidden');
    const ref: ArticleRef = { id: row.id, slug: row.slug, authorId: row.authorId };
    for (const listener of this.deletedListeners) await listener(ref);
    await this.articles.delete({ id: row.id });
  }

  async get(slug: string, viewerId?: string): Promise<Article> {
    return this.toArticle(await this.requireRow(slug), viewerId);
  }

  /** The id, slug and author of an article; 404 when there is none. */
  async ref(slug: string): Promise<ArticleRef> {
    const row = await this.requireRow(slug);
    return { id: row.id, slug: row.slug, authorId: row.authorId };
  }

  async list(filters: ListFilters, viewerId?: string): Promise<ArticlePage> {
    const query: ArticleQuery = { ...page(filters.limit, filters.offset) };
    if (filters.tag) query.tag = filters.tag;
    if (filters.author) {
      const author = await this.identity.findByUsername(filters.author);
      query.authorIds = author ? [author.id] : [];
    }
    if (filters.favorited) {
      const fan = await this.identity.findByUsername(filters.favorited);
      if (!fan) return { articles: [], articlesCount: 0 };
      query.favoritedBy = fan.id;
    }
    return this.search(query, viewerId);
  }

  /** The articles of the users `viewerId` follows, newest first. */
  async feed(viewerId: string, limit?: number, offset?: number): Promise<ArticlePage> {
    const authorIds = await this.profiles.followeeIds(viewerId);
    return this.search({ ...page(limit, offset), authorIds }, viewerId);
  }

  /** Summaries of these articles, in the order of `ids`; unknown ids are left out. */
  async summaries(ids: readonly string[], viewerId?: string): Promise<ArticleSummary[]> {
    if (ids.length === 0) return [];
    const rows = await this.articles.find({ id: { in: [...ids] } });
    const byId = new Map(rows.map((row) => [row.id, row]));
    const ordered = ids.map((id) => byId.get(id)).filter((row): row is ArticleRow => row !== undefined);
    const articles = await this.hydrate(ordered, viewerId);
    return articles.map(({ body: _body, ...summary }) => summary);
  }

  async favorite(userId: string, slug: string): Promise<Article> {
    const row = await this.requireRow(slug);
    if (!(await this.favorites.exists({ userId, articleId: row.id }))) {
      await this.favorites.save({ userId, articleId: row.id });
    }
    return this.toArticle(row, userId);
  }

  async unfavorite(userId: string, slug: string): Promise<Article> {
    const row = await this.requireRow(slug);
    await this.favorites.delete({ userId, articleId: row.id });
    return this.toArticle(row, userId);
  }

  /** Every tag in use, the most used first. */
  allTags(): Promise<string[]> {
    return this.articles.allTags();
  }

  private async search(query: ArticleQuery, viewerId?: string): Promise<ArticlePage> {
    const { rows, total } = await this.articles.search(query);
    const articles = await this.hydrate(rows, viewerId);
    return { articles: articles.map(({ body: _body, ...summary }) => summary), articlesCount: total };
  }

  private async requireRow(slug: string): Promise<ArticleRow> {
    const row = await this.articles.findOne({ slug });
    if (!row) throw conduitError(404, 'article', 'not found');
    return row;
  }

  private async uniqueSlug(title: string, articleId?: string): Promise<string> {
    const base = slugify(title);
    let slug = base;
    for (;;) {
      const existing = await this.articles.findOne({ slug });
      if (!existing || existing.id === articleId) return slug;
      slug = `${base}-${crypto.randomUUID().slice(0, 8)}`;
    }
  }

  private async replaceTags(articleId: string, tagList: string[]): Promise<void> {
    const current = await this.tags.find({ articleId });
    for (const row of current) await this.tags.delete({ articleId, tag: row.tag });
    if (tagList.length > 0) {
      await this.tags.saveMany(tagList.map((tag, position) => ({ articleId, tag, position })));
    }
  }

  private async toArticle(row: ArticleRow, viewerId?: string): Promise<Article> {
    const [article] = await this.hydrate([row], viewerId);
    return article as Article;
  }

  private async hydrate(rows: ArticleRow[], viewerId?: string): Promise<Article[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((row) => row.id);
    const [tagRows, counts, favoritedRows, authors] = await Promise.all([
      this.tags.find({ articleId: { in: ids } }, { orderBy: 'position ASC' }),
      this.articles.favoriteCounts(ids),
      viewerId ? this.favorites.find({ userId: viewerId, articleId: { in: ids } }) : Promise.resolve([]),
      this.profiles.profilesFor(
        rows.map((row) => row.authorId),
        viewerId,
      ),
    ]);
    const tagsOf = new Map<string, string[]>();
    for (const tag of tagRows) tagsOf.set(tag.articleId, [...(tagsOf.get(tag.articleId) ?? []), tag.tag]);
    const favorited = new Set(favoritedRows.map((fav) => fav.articleId));
    return rows.map((row) => ({
      slug: row.slug,
      title: row.title,
      description: row.description,
      body: row.body,
      tagList: tagsOf.get(row.id) ?? [],
      createdAt: new Date(row.createdAt).toISOString(),
      updatedAt: new Date(row.updatedAt).toISOString(),
      favorited: favorited.has(row.id),
      favoritesCount: counts.get(row.id) ?? 0,
      author: authors.get(row.authorId) ?? { username: 'unknown', bio: null, image: null, following: false },
    }));
  }
}
