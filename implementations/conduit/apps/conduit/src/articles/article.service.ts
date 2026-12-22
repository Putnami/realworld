import type { Repository } from '@putnami/database';
import type { BlockService } from '../blocks';
import { conduitError } from '../identity';
import type { Profile, ProfileService } from '../profiles';
import type { ArticleRow, ArticlesTable, ArticleTagsTable, FavoritesTable } from './articles.tables';

/** An article in a list: everything but its body. */
export interface ArticleListItem {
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

/** A single article, with its body. */
export interface Article extends ArticleListItem {
  body: string;
}

export interface ArticlePage {
  articles: ArticleListItem[];
  articlesCount: number;
}

export interface ArticleQuery {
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

/** The ids behind a slug. */
export interface ArticleRef {
  id: string;
  slug: string;
  authorId: string;
}

/** A word to find in an article, or the authors that match it. */
export interface SearchTerm {
  word: string;
  authorIds: readonly string[];
}

/** An article a search found, and how many users favorited it. */
export interface ArticleMatch {
  id: string;
  favorites: number;
}

/** An article as its author exports it. */
export type ArticleExport = Omit<Article, 'favorited' | 'favoritesCount' | 'author'>;

/** Called with the id of each deleted article. */
export type ArticleDeletedListener = (articleId: string) => Promise<void>;

/** Called with the id of the user and the article they favorited, or no longer do. */
export type FavoriteListener = (userId: string, article: ArticleRef) => Promise<void>;

type Filter = { authorId?: { in: string[] }; id?: { in: string[] } };

const DEFAULT_LIMIT = 20;

function blank(value: unknown): boolean {
  return typeof value !== 'string' || value.trim() === '';
}

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `${base || 'article'}-${crypto.randomUUID().slice(0, 8)}`;
}

function tagsOf(value: unknown): string[] {
  if (!Array.isArray(value)) throw conduitError(422, 'tagList', 'must be an array of strings');
  const tags: string[] = [];
  for (const tag of value) {
    if (typeof tag !== 'string') throw conduitError(422, 'tagList', 'must be an array of strings');
    const trimmed = tag.trim();
    if (trimmed && !tags.includes(trimmed)) tags.push(trimmed);
  }
  return tags;
}

function bounded(value: number | undefined, fallback: number, max: number): number {
  if (value === undefined || !Number.isFinite(value) || value < 0) return fallback;
  return Math.min(Math.floor(value), max);
}

/** Articles, their tags, favorites and the feed. */
export class ArticleService {
  private readonly deletedListeners: ArticleDeletedListener[] = [];
  private readonly favoriteListeners: FavoriteListener[] = [];
  private readonly unfavoriteListeners: FavoriteListener[] = [];

  constructor(
    private readonly profiles: ProfileService,
    private readonly blocks: BlockService,
    private readonly articles: Repository<typeof ArticlesTable>,
    private readonly tags: Repository<typeof ArticleTagsTable>,
    private readonly favorites: Repository<typeof FavoritesTable>,
  ) {}

  /** Subscribes to article deletions. */
  onDelete(listener: ArticleDeletedListener): void {
    this.deletedListeners.push(listener);
  }

  /** Subscribes to new favorites. */
  onFavorite(listener: FavoriteListener): void {
    this.favoriteListeners.push(listener);
  }

  /** Subscribes to removed favorites. */
  onUnfavorite(listener: FavoriteListener): void {
    this.unfavoriteListeners.push(listener);
  }

  async list(query: ArticleQuery, viewerId?: string): Promise<ArticlePage> {
    const filter: Filter = {};
    if (query.author !== undefined) {
      const authorId = await this.profiles.idOf(query.author);
      if (!authorId) return { articles: [], articlesCount: 0 };
      filter.authorId = { in: [authorId] };
    }
    let ids: string[] | undefined;
    if (query.tag !== undefined) {
      ids = (await this.tags.find({ tag: query.tag })).map((row) => row.articleId);
    }
    if (query.favorited !== undefined) {
      const userId = await this.profiles.idOf(query.favorited);
      const favored = userId ? (await this.favorites.find({ userId })).map((row) => row.articleId) : [];
      ids = ids ? ids.filter((id) => favored.includes(id)) : favored;
    }
    if (ids) {
      if (ids.length === 0) return { articles: [], articlesCount: 0 };
      filter.id = { in: ids };
    }
    return this.page(filter, query, viewerId);
  }

  /** The articles of the authors the viewer follows, newest first. */
  async feed(viewerId: string, query: Pick<ArticleQuery, 'limit' | 'offset'>): Promise<ArticlePage> {
    const followed = await this.profiles.followedIds(viewerId);
    if (followed.length === 0) return { articles: [], articlesCount: 0 };
    return this.page({ authorId: { in: followed } }, query, viewerId);
  }

  async get(slug: string, viewerId?: string): Promise<Article> {
    const row = await this.rowOf(slug);
    const [item] = await this.items([row], viewerId);
    return { ...(item as ArticleListItem), body: row.body };
  }

  async create(authorId: string, input: ArticleInput): Promise<Article> {
    for (const field of ['title', 'description', 'body'] as const) {
      if (blank(input[field])) throw conduitError(422, field, "can't be blank");
    }
    const tagList = input.tagList === undefined ? [] : tagsOf(input.tagList);
    const now = new Date().toISOString();
    const row = await this.articles.save({
      id: crypto.randomUUID(),
      slug: slugify(String(input.title)),
      title: String(input.title).trim(),
      description: String(input.description).trim(),
      body: String(input.body),
      authorId,
      createdAt: now,
      updatedAt: now,
    });
    await this.writeTags(row.id, tagList);
    return this.get(row.slug, authorId);
  }

  async update(userId: string, slug: string, input: ArticleInput): Promise<Article> {
    const row = await this.ownedRow(userId, slug);
    const next = { ...row };
    for (const field of ['title', 'description', 'body'] as const) {
      if (input[field] === undefined) continue;
      if (blank(input[field])) throw conduitError(422, field, "can't be blank");
      next[field] = field === 'body' ? String(input[field]) : String(input[field]).trim();
    }
    const tagList = input.tagList === undefined ? undefined : tagsOf(input.tagList);
    const now = new Date();
    if (now.getTime() <= Date.parse(row.updatedAt)) now.setTime(Date.parse(row.updatedAt) + 1);
    next.updatedAt = now.toISOString();
    await this.articles.save(next);
    if (tagList) {
      await this.tags.delete({ articleId: row.id });
      await this.writeTags(row.id, tagList);
    }
    return this.get(row.slug, userId);
  }

  async delete(userId: string, slug: string): Promise<void> {
    const row = await this.ownedRow(userId, slug);
    await this.drop(row.id);
  }

  async favorite(userId: string, slug: string): Promise<Article> {
    const row = await this.rowOf(slug);
    if (await this.blocks.isBlocked(row.authorId, userId)) throw conduitError(403, 'article', 'forbidden');
    if (!(await this.favorites.exists({ userId, articleId: row.id }))) {
      await this.favorites.save({ userId, articleId: row.id });
      await Promise.all(this.favoriteListeners.map((listener) => listener(userId, row)));
    }
    return this.get(slug, userId);
  }

  async unfavorite(userId: string, slug: string): Promise<Article> {
    const row = await this.rowOf(slug);
    await this.favorites.delete({ userId, articleId: row.id });
    await Promise.all(this.unfavoriteListeners.map((listener) => listener(userId, row)));
    return this.get(slug, userId);
  }

  /** The articles of an author, oldest first, with their bodies and tags. */
  async exportOf(authorId: string): Promise<ArticleExport[]> {
    const rows = await this.articles.find({ authorId }, { orderBy: 'createdAt ASC' });
    if (rows.length === 0) return [];
    const tags = await this.tags.find({ articleId: { in: rows.map((row) => row.id) } }, { orderBy: 'position ASC' });
    return rows.map(({ id, slug, title, description, body, createdAt, updatedAt }) => ({
      slug,
      title,
      description,
      body,
      tagList: tags.filter((tag) => tag.articleId === id).map((tag) => tag.tag),
      createdAt,
      updatedAt,
    }));
  }

  /** The slugs of the articles a user favorited, the first favorited first. */
  async favoritesOf(userId: string): Promise<string[]> {
    const rows = await this.favorites.find({ userId }, { orderBy: 'createdAt ASC' });
    const headings = await this.headings(rows.map((row) => row.articleId));
    return rows.flatMap((row) => headings.get(row.articleId)?.slug ?? []);
  }

  /** Drops the articles and the favorites of a user. */
  async dropUser(userId: string): Promise<void> {
    await this.favorites.deleteMany({ userId });
    for (const row of await this.articles.find({ authorId: userId })) await this.drop(row.id);
  }

  /** Every tag in use, the most used first. */
  async allTags(): Promise<string[]> {
    const conn = await this.tags.conn('read');
    const rows = await conn<{ tag: string }[]>`
      SELECT tag FROM article_tags GROUP BY tag ORDER BY count(*) DESC, tag ASC
    `;
    return rows.map((row) => row.tag);
  }

  /** The id and author of an article; 404 when unknown. */
  async ref(slug: string): Promise<ArticleRef> {
    const { id, authorId } = await this.rowOf(slug);
    return { id, slug, authorId };
  }

  /** The slug and title of these articles, by article id. */
  async headings(ids: readonly string[]): Promise<Map<string, { slug: string; title: string }>> {
    if (ids.length === 0) return new Map();
    const rows = await this.articles.find({ id: { in: [...new Set(ids)] } });
    return new Map(rows.map(({ id, slug, title }) => [id, { slug, title }]));
  }

  /** The list items of these article ids, seen by a viewer, in the order given. */
  async itemsByIds(ids: readonly string[], viewerId?: string): Promise<ArticleListItem[]> {
    if (ids.length === 0) return [];
    const rows = await this.articles.find({ id: { in: [...ids] } });
    const byId = new Map(rows.map((row) => [row.id, row]));
    return this.items(
      ids.map((id) => byId.get(id)).filter((row): row is ArticleRow => row !== undefined),
      viewerId,
    );
  }

  /** The articles a viewer may see among these, in the order given. */
  async visibleIds(ids: readonly string[], viewerId: string): Promise<string[]> {
    const hidden = await this.blocks.blockedIds(viewerId);
    if (ids.length === 0 || hidden.length === 0) return [...ids];
    const rows = await this.articles.find({ id: { in: [...ids] }, authorId: { in: hidden } });
    const hiddenIds = new Set(rows.map((row) => row.id));
    return ids.filter((id) => !hiddenIds.has(id));
  }

  /** The articles whose title or body contain each word, or whose author is one of its authors, newest first. */
  async matching(terms: readonly SearchTerm[], viewerId?: string): Promise<ArticleMatch[]> {
    const conn = await this.articles.conn('read');
    const hidden = await this.blocks.blockedIds(viewerId);
    const words = terms.map((term) => term.word);
    const authors = terms.map((term) => term.authorIds.join(','));
    return conn<ArticleMatch[]>`
      SELECT a.id, count(f.user_id)::int AS favorites
      FROM articles a LEFT JOIN favorites f ON f.article_id = a.id
      WHERE NOT EXISTS (
        SELECT 1 FROM unnest(${words}::text[], ${authors}::text[]) AS term (word, authors)
        WHERE strpos(lower(a.title), lower(term.word)) = 0
          AND strpos(lower(a.body), lower(term.word)) = 0
          AND NOT (a.author_id::text = ANY(string_to_array(term.authors, ',')))
      )
        AND NOT (a.author_id::text = ANY(${hidden}::text[]))
      GROUP BY a.id ORDER BY a.created_at DESC
    `;
  }

  private async drop(articleId: string): Promise<void> {
    for (const listener of this.deletedListeners) await listener(articleId);
    await this.articles.delete({ id: articleId });
  }

  private async page(filter: Filter, query: ArticleQuery, viewerId?: string): Promise<ArticlePage> {
    const limit = bounded(query.limit, DEFAULT_LIMIT, 100);
    const offset = bounded(query.offset, 0, Number.MAX_SAFE_INTEGER);
    const hidden = await this.blocks.blockedIds(viewerId);
    const authors = filter.authorId?.in;
    const ids = filter.id?.in;
    const conn = await this.articles.conn('read');
    const found = await conn<{ id: string }[]>`
      SELECT id FROM articles
      WHERE (${authors === undefined} OR author_id::text = ANY(${authors ?? []}::text[]))
        AND (${ids === undefined} OR id::text = ANY(${ids ?? []}::text[]))
        AND NOT (author_id::text = ANY(${hidden}::text[]))
      ORDER BY created_at DESC
    `;
    const page = found.slice(offset, offset + limit).map((row) => row.id);
    return { articles: await this.itemsByIds(page, viewerId), articlesCount: found.length };
  }

  private async items(rows: readonly ArticleRow[], viewerId?: string): Promise<ArticleListItem[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((row) => row.id);
    const [tagRows, favoriteRows, authors] = await Promise.all([
      this.tags.find({ articleId: { in: ids } }, { orderBy: 'position ASC' }),
      this.favorites.find({ articleId: { in: ids } }),
      this.profiles.profilesOf(
        rows.map((row) => row.authorId),
        viewerId,
      ),
    ]);
    return rows.map((row) => {
      const favorites = favoriteRows.filter((fav) => fav.articleId === row.id);
      const author = authors.get(row.authorId) ?? { username: 'unknown', bio: null, image: null, following: false };
      return {
        slug: row.slug,
        title: row.title,
        description: row.description,
        tagList: tagRows.filter((tag) => tag.articleId === row.id).map((tag) => tag.tag),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        favorited: viewerId !== undefined && favorites.some((fav) => fav.userId === viewerId),
        favoritesCount: favorites.length,
        author,
      };
    });
  }

  private async writeTags(articleId: string, tagList: readonly string[]): Promise<void> {
    if (tagList.length === 0) return;
    await this.tags.saveMany(tagList.map((tag, position) => ({ articleId, tag, position })));
  }

  private async rowOf(slug: string): Promise<ArticleRow> {
    const row = await this.articles.findOne({ slug });
    if (!row) throw conduitError(404, 'article', 'not found');
    return row;
  }

  private async ownedRow(userId: string, slug: string): Promise<ArticleRow> {
    const row = await this.rowOf(slug);
    if (row.authorId !== userId) throw conduitError(403, 'article', 'forbidden');
    return row;
  }
}
