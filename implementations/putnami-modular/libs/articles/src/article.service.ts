import type { Repository } from '@putnami/database';
import { domainError, type IdentityService } from 'identity';
import type { Profile, ProfileService } from 'profiles';
import type { ArticleRow, ArticlesTable } from './articles.table';

export interface ArticleSummary {
  slug: string;
  title: string;
  description: string;
  tagList: string[];
  createdAt: string;
  updatedAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: Profile;
}

export interface Article extends ArticleSummary {
  body: string;
}

export interface ArticleList {
  articles: ArticleSummary[];
  articlesCount: number;
}

export interface ListFilters {
  tag?: string;
  author?: string;
  favorited?: string;
  limit?: number;
  offset?: number;
}

export interface ArticleInput {
  title?: unknown;
  description?: unknown;
  body?: unknown;
  tagList?: unknown;
}

/** Called after an article is deleted, with its id, so that other domains drop what refers to it. */
export type ArticleDeletedListener = (articleId: string) => Promise<void>;

interface ListedRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: string[];
  authorId: string;
  createdAt: Date | string;
  updatedAt: Date | string;
  favoritesCount: number;
  favorited: boolean;
}

const iso = (value: Date | string): string => new Date(value).toISOString();

const text = (field: string, value: unknown): string => {
  if (typeof value !== 'string' || value.trim() === '') throw domainError(422, field, "can't be blank");
  return value;
};

const tags = (value: unknown): string[] => {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== 'string'))
    throw domainError(422, 'tagList', 'is invalid');
  return [...new Set((value as string[]).map((tag) => tag.trim()).filter((tag) => tag !== ''))];
};

const slugify = (title: string): string =>
  `${
    title
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'article'
  }-${crypto.randomUUID().slice(0, 8)}`;

const DEFAULT_LIMIT = 20;
const clamp = (value: number | undefined, fallback: number, max: number) =>
  Number.isFinite(value) && (value as number) >= 0 ? Math.min(Math.floor(value as number), max) : fallback;

/** Articles, tags, favorites and the feed. */
export class ArticleService {
  private readonly deletedListeners: ArticleDeletedListener[] = [];

  constructor(
    private readonly identity: IdentityService,
    private readonly profiles: ProfileService,
    private readonly articles: Repository<typeof ArticlesTable>,
  ) {}

  /** Lets another domain react to a deletion without this one knowing it. */
  onDeleted(listener: ArticleDeletedListener): void {
    this.deletedListeners.push(listener);
  }

  async list(filters: ListFilters, viewerId?: string): Promise<ArticleList> {
    let authorId: string | null = null;
    let favoritedBy: string | null = null;
    if (filters.author !== undefined) {
      const author = await this.identity.byUsername(filters.author);
      if (!author) return { articles: [], articlesCount: 0 };
      authorId = author.id;
    }
    if (filters.favorited !== undefined) {
      const fan = await this.identity.byUsername(filters.favorited);
      if (!fan) return { articles: [], articlesCount: 0 };
      favoritedBy = fan.id;
    }
    return this.query({ tag: filters.tag ?? null, authorId, favoritedBy, authorIds: null }, filters, viewerId);
  }

  async feed(viewerId: string, page: { limit?: number; offset?: number } = {}): Promise<ArticleList> {
    const followees = await this.profiles.followeeIds(viewerId);
    if (followees.length === 0) return { articles: [], articlesCount: 0 };
    return this.query({ tag: null, authorId: null, favoritedBy: null, authorIds: followees.join(',') }, page, viewerId);
  }

  async get(slug: string, viewerId?: string): Promise<Article> {
    const [row] = await this.select(slug, viewerId);
    if (!row) throw domainError(404, 'article', 'not found');
    return (await this.present([row], viewerId, true))[0] as Article;
  }

  async create(authorId: string, input: ArticleInput): Promise<Article> {
    const title = text('title', input.title);
    const description = text('description', input.description);
    const body = text('body', input.body);
    const now = new Date().toISOString();
    const row = await this.articles.save({
      id: crypto.randomUUID(),
      slug: slugify(title),
      title,
      description,
      body,
      tagList: tags(input.tagList ?? undefined),
      authorId,
      createdAt: now,
      updatedAt: now,
    });
    return this.get(row.slug, authorId);
  }

  async update(userId: string, slug: string, input: ArticleInput): Promise<Article> {
    const row = await this.owned(userId, slug);
    const next: ArticleRow = { ...row, updatedAt: new Date().toISOString() };
    if ('title' in input) next.title = text('title', input.title);
    if ('description' in input) next.description = text('description', input.description);
    if ('body' in input) next.body = text('body', input.body);
    if ('tagList' in input) {
      if (input.tagList === null) throw domainError(422, 'tagList', 'is invalid');
      next.tagList = tags(input.tagList);
    }
    await this.articles.save(next);
    return this.get(row.slug, userId);
  }

  async delete(userId: string, slug: string): Promise<void> {
    const row = await this.owned(userId, slug);
    await this.articles.delete({ id: row.id });
    for (const listener of this.deletedListeners) await listener(row.id);
  }

  async favorite(userId: string, slug: string): Promise<Article> {
    const id = await this.idOf(slug);
    await this.articles
      .sql`INSERT INTO favorites (user_id, article_id) VALUES (${userId}, ${id}) ON CONFLICT DO NOTHING`;
    return this.get(slug, userId);
  }

  async unfavorite(userId: string, slug: string): Promise<Article> {
    const id = await this.idOf(slug);
    await this.articles.sql`DELETE FROM favorites WHERE user_id = ${userId} AND article_id = ${id}`;
    return this.get(slug, userId);
  }

  async tags(): Promise<string[]> {
    const rows = await this.articles.sql<{ tag: string }[]>`
      SELECT tag FROM (SELECT unnest(tag_list) AS tag FROM articles) t GROUP BY tag ORDER BY count(*) DESC, tag`;
    return rows.map((row) => row.tag);
  }

  /** The id of the article a slug names, for domains that attach data to articles. Throws 404 when none. */
  async idOf(slug: string): Promise<string> {
    const row = await this.articles.findOne({ slug });
    if (!row) throw domainError(404, 'article', 'not found');
    return row.id;
  }

  /** The summaries of these articles, in the order of `ids`, as the viewer sees them; unknown ids are skipped. */
  async summariesOf(ids: readonly string[], viewerId?: string): Promise<ArticleSummary[]> {
    if (ids.length === 0) return [];
    const viewer = viewerId ?? null;
    const rows = await this.articles.sql<ListedRow[]>`
      SELECT a.id, a.slug, a.title, a.description, a.body, a.tag_list, a.author_id, a.created_at, a.updated_at,
        (SELECT count(*)::int FROM favorites f WHERE f.article_id = a.id) AS favorites_count,
        EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${viewer}::uuid) AS favorited
      FROM articles a WHERE a.id::text = ANY (string_to_array(${ids.join(',')}::text, ','))`;
    const byId = new Map(rows.map((row) => [row.id, row]));
    const ordered = ids.flatMap((id) => byId.get(id) ?? []);
    return this.present(ordered, viewerId, false);
  }

  /** The author id of an article, or undefined. */
  async authorOf(slug: string): Promise<string | undefined> {
    return (await this.articles.findOne({ slug }))?.authorId;
  }

  private async owned(userId: string, slug: string): Promise<ArticleRow> {
    const row = await this.articles.findOne({ slug });
    if (!row) throw domainError(404, 'article', 'not found');
    if (row.authorId !== userId) throw domainError(403, 'article', 'forbidden');
    return row;
  }

  private async select(slug: string, viewerId?: string): Promise<ListedRow[]> {
    const viewer = viewerId ?? null;
    return await this.articles.sql<ListedRow[]>`
      SELECT a.id, a.slug, a.title, a.description, a.body, a.tag_list, a.author_id, a.created_at, a.updated_at,
        (SELECT count(*)::int FROM favorites f WHERE f.article_id = a.id) AS favorites_count,
        EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${viewer}::uuid) AS favorited
      FROM articles a WHERE a.slug = ${slug}`;
  }

  private async query(
    where: { tag: string | null; authorId: string | null; favoritedBy: string | null; authorIds: string | null },
    page: { limit?: number; offset?: number },
    viewerId?: string,
  ): Promise<ArticleList> {
    const limit = clamp(page.limit, DEFAULT_LIMIT, 100);
    const offset = clamp(page.offset, 0, Number.MAX_SAFE_INTEGER);
    const viewer = viewerId ?? null;
    const { tag, authorId, favoritedBy, authorIds } = where;
    const rows = await this.articles.sql<ListedRow[]>`
      SELECT a.id, a.slug, a.title, a.description, a.body, a.tag_list, a.author_id, a.created_at, a.updated_at,
        (SELECT count(*)::int FROM favorites f WHERE f.article_id = a.id) AS favorites_count,
        EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${viewer}::uuid) AS favorited
      FROM articles a
      WHERE (${tag}::text IS NULL OR ${tag}::text = ANY (a.tag_list))
        AND (${authorId}::uuid IS NULL OR a.author_id = ${authorId}::uuid)
        AND (${favoritedBy}::uuid IS NULL OR EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${favoritedBy}::uuid))
        AND (${authorIds}::text IS NULL OR a.author_id::text = ANY (string_to_array(${authorIds}::text, ',')))
      ORDER BY a.created_at DESC, a.id
      LIMIT ${limit} OFFSET ${offset}`;
    const [count] = await this.articles.sql<{ count: number }[]>`
      SELECT count(*)::int AS count FROM articles a
      WHERE (${tag}::text IS NULL OR ${tag}::text = ANY (a.tag_list))
        AND (${authorId}::uuid IS NULL OR a.author_id = ${authorId}::uuid)
        AND (${favoritedBy}::uuid IS NULL OR EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${favoritedBy}::uuid))
        AND (${authorIds}::text IS NULL OR a.author_id::text = ANY (string_to_array(${authorIds}::text, ',')))`;
    return { articles: await this.present(rows, viewerId, false), articlesCount: count?.count ?? 0 };
  }

  private async present(rows: ListedRow[], viewerId: string | undefined, withBody: boolean): Promise<ArticleSummary[]> {
    const authors = await this.profiles.profilesOf(
      rows.map((row) => row.authorId),
      viewerId,
    );
    return rows.map((row) => {
      const summary: ArticleSummary = {
        slug: row.slug,
        title: row.title,
        description: row.description,
        tagList: row.tagList ?? [],
        createdAt: iso(row.createdAt),
        updatedAt: iso(row.updatedAt),
        favorited: Boolean(row.favorited),
        favoritesCount: Number(row.favoritesCount),
        author: authors.get(row.authorId) ?? { username: 'unknown', bio: null, image: null, following: false },
      };
      return withBody ? ({ ...summary, body: row.body } as Article) : summary;
    });
  }
}
