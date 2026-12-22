import type { Repository } from '@putnami/database';
import type { BlockService } from '../blocks';
import { conduitError, type UserService } from '../identity';
import { atomically } from '../lib/transaction';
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

/** What a text search looks for, with what the other domains know about it. */
export interface ArticleSearch {
  /** The words an article must all match, in its title, its body or through its author. */
  words: readonly string[];
  /** The authors that match a word by themselves. */
  authorMatches: readonly { word: string; authorId: string }[];
  /** Orders by the number of favorites plus these points, by article id; without it, the newest comes first. */
  points?: ReadonlyMap<string, number>;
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

/** What a link to an article needs. */
export interface ArticleTitle {
  slug: string;
  title: string;
}

/** An article as its author exports it. */
export type ArticleExport = Pick<
  Article,
  'slug' | 'title' | 'description' | 'body' | 'tagList' | 'createdAt' | 'updatedAt'
>;

/** Called with the id of each deleted article. */
export type ArticleDeletedListener = (articleId: string) => Promise<void>;

/** Called with the user who favorites, or no longer favorites, an article. */
export type FavoriteListener = (userId: string, article: ArticleRef) => Promise<void>;

type Filter = { authorId?: { in?: string[]; notIn?: string[] }; id?: { in: string[] } };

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
    users: UserService,
    private readonly profiles: ProfileService,
    private readonly blocks: BlockService,
    private readonly articles: Repository<typeof ArticlesTable>,
    private readonly tags: Repository<typeof ArticleTagsTable>,
    private readonly favorites: Repository<typeof FavoritesTable>,
  ) {
    users.onDelete((userId) => this.dropUser(userId));
  }

  /** Subscribes to article deletions, also those of a deleted author. */
  onDelete(listener: ArticleDeletedListener): void {
    this.deletedListeners.push(listener);
  }

  /** Subscribes to new favorites. */
  onFavorite(listener: FavoriteListener): void {
    this.favoriteListeners.push(listener);
  }

  /** Subscribes to removed favorites; a deleted user drops theirs without a call. */
  onUnfavorite(listener: FavoriteListener): void {
    this.unfavoriteListeners.push(listener);
  }

  /** The articles that match the query, newest first, without those of the authors the viewer blocks. */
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

  /** The articles that match every word, ignoring case, without those of the authors the viewer blocks. */
  async search(search: ArticleSearch, viewerId?: string): Promise<ArticlePage> {
    const limit = bounded(search.limit, DEFAULT_LIMIT, 100);
    const offset = bounded(search.offset, 0, Number.MAX_SAFE_INTEGER);
    const hidden = await this.blocks.hiddenFrom(viewerId);
    const conn = await this.articles.conn('read');
    const authorIds = search.authorMatches.map((match) => match.authorId);
    const authorWords = search.authorMatches.map((match) => match.word);
    // strpos() and not LIKE: `%`, `_` and `\` are ordinary characters of a word.
    // The collation makes lower() know every letter, also in a database of the C locale.
    const matching = () => conn`
      a.author_id::text <> ALL(${hidden}::text[]) AND NOT EXISTS (
        SELECT 1 FROM unnest(${[...search.words]}::text[]) AS w (word)
        WHERE strpos(lower(a.title COLLATE "und-x-icu"), lower(w.word COLLATE "und-x-icu")) = 0
          AND strpos(lower(a.body COLLATE "und-x-icu"), lower(w.word COLLATE "und-x-icu")) = 0
          AND (a.author_id::text, w.word) NOT IN (
            SELECT author_id, word FROM unnest(${authorIds}::text[], ${authorWords}::text[]) AS m (author_id, word)
          )
      )
    `;
    const newestFirst = conn`a.created_at DESC, a.id DESC`;
    const rows = search.points
      ? await conn<{ id: string }[]>`
          SELECT a.id FROM articles a
          LEFT JOIN (SELECT article_id, count(*) AS total FROM favorites GROUP BY article_id) f ON f.article_id = a.id
          LEFT JOIN unnest(${[...search.points.keys()]}::text[], ${[...search.points.values()]}::int[])
            AS p (article_id, total) ON p.article_id = a.id::text
          WHERE ${matching()}
          ORDER BY coalesce(f.total, 0) + coalesce(p.total, 0) DESC, ${newestFirst}
          LIMIT ${limit} OFFSET ${offset}
        `
      : await conn<{ id: string }[]>`
          SELECT a.id FROM articles a WHERE ${matching()} ORDER BY ${newestFirst} LIMIT ${limit} OFFSET ${offset}
        `;
    const [total] = await conn<{ count: number }[]>`
      SELECT count(*)::int AS count FROM articles a WHERE ${matching()}
    `;
    const ids = rows.map((row) => row.id);
    return { articles: await this.itemsByIds(ids, viewerId), articlesCount: total?.count ?? 0 };
  }

  /** The articles of the authors the viewer follows and does not block, newest first. */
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
    await atomically(async () => {
      for (const listener of this.deletedListeners) await listener(row.id);
      await this.articles.delete({ id: row.id });
    });
  }

  /** Favorites an article; 403 when its author blocks the user. */
  async favorite(userId: string, slug: string): Promise<Article> {
    const row = await this.openRef(slug, userId);
    if (!(await this.favorites.exists({ userId, articleId: row.id }))) {
      await atomically(async () => {
        await this.favorites.save({ userId, articleId: row.id });
        for (const listener of this.favoriteListeners) await listener(userId, row);
      });
    }
    return this.get(slug, userId);
  }

  async unfavorite(userId: string, slug: string): Promise<Article> {
    const row = await this.rowOf(slug);
    await atomically(async () => {
      await this.favorites.delete({ userId, articleId: row.id });
      for (const listener of this.unfavoriteListeners) await listener(userId, row);
    });
    return this.get(slug, userId);
  }

  /** All the articles of a user, oldest first. */
  async exportOf(userId: string): Promise<ArticleExport[]> {
    const conn = await this.articles.conn('read');
    const rows = await conn<ArticleRow[]>`
      SELECT id, slug, title, description, body, created_at, updated_at FROM articles
      WHERE author_id = ${userId} ORDER BY created_at, id
    `;
    const tagRows = await conn<{ articleId: string; tag: string }[]>`
      SELECT t.article_id, t.tag FROM article_tags t JOIN articles a ON a.id = t.article_id
      WHERE a.author_id = ${userId} ORDER BY t.position
    `;
    const tags = Map.groupBy(tagRows, (row) => row.articleId);
    return rows.map((row) => ({
      slug: row.slug,
      title: row.title,
      description: row.description,
      body: row.body,
      tagList: (tags.get(row.id) ?? []).map(({ tag }) => tag),
      createdAt: new Date(row.createdAt).toISOString(),
      updatedAt: new Date(row.updatedAt).toISOString(),
    }));
  }

  /** The slugs of all the articles a user favorited, the oldest favorite first. */
  async exportFavoritesOf(userId: string): Promise<string[]> {
    const conn = await this.favorites.conn('read');
    const rows = await conn<{ slug: string }[]>`
      SELECT a.slug FROM favorites f JOIN articles a ON a.id = f.article_id
      WHERE f.user_id = ${userId} ORDER BY f.created_at, a.id
    `;
    return rows.map((row) => row.slug);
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

  /** The id and author of an article a user reacts to; 404 when unknown, 403 when its author blocks the user. */
  async openRef(slug: string, userId: string): Promise<ArticleRef> {
    const article = await this.ref(slug);
    if (await this.blocks.isBlocking(article.authorId, userId)) throw conduitError(403, 'article', 'forbidden');
    return article;
  }

  /** Those of these article ids whose author the viewer does not block, in the order given. */
  async visibleIds(ids: readonly string[], viewerId: string): Promise<string[]> {
    const hidden = await this.blocks.hiddenFrom(viewerId);
    if (hidden.length === 0 || ids.length === 0) return [...ids];
    const conn = await this.articles.conn('read');
    const rows = await conn<{ id: string }[]>`
      SELECT id FROM articles WHERE id::text = ANY(${[...ids]}::text[]) AND author_id::text = ANY(${hidden}::text[])
    `;
    const left = new Set(rows.map((row) => row.id));
    return ids.filter((id) => !left.has(id));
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

  /** The slugs and titles of these article ids, by article id. */
  async titlesByIds(ids: readonly string[]): Promise<Map<string, ArticleTitle>> {
    if (ids.length === 0) return new Map();
    // Not find(), which returns 1000 rows at most.
    const conn = await this.articles.conn('read');
    const rows = await conn<{ id: string; slug: string; title: string }[]>`
      SELECT id, slug, title FROM articles WHERE id = ANY(${[...new Set(ids)]}::text[]::uuid[])
    `;
    return new Map(rows.map(({ id, slug, title }) => [id, { slug, title }]));
  }

  /** Drops the favorites and the articles of a deleted user, each article as its own deletion does. */
  private async dropUser(userId: string): Promise<void> {
    const conn = await this.articles.conn();
    await conn`DELETE FROM favorites WHERE user_id = ${userId}`;
    const rows = await conn<{ id: string }[]>`SELECT id FROM articles WHERE author_id = ${userId}`;
    for (const { id } of rows) {
      for (const listener of this.deletedListeners) await listener(id);
    }
    await conn`DELETE FROM articles WHERE author_id = ${userId}`;
  }

  private async page(wanted: Filter, query: ArticleQuery, viewerId?: string): Promise<ArticlePage> {
    const hidden = await this.blocks.hiddenFrom(viewerId);
    const filter = hidden.length > 0 ? { ...wanted, authorId: { ...wanted.authorId, notIn: hidden } } : wanted;
    const limit = bounded(query.limit, DEFAULT_LIMIT, 100);
    const offset = bounded(query.offset, 0, Number.MAX_SAFE_INTEGER);
    const rows = await this.articles.find(filter, { orderBy: 'createdAt DESC', limit, offset });
    return { articles: await this.items(rows, viewerId), articlesCount: await this.count(filter) };
  }

  private async count(filter: Filter): Promise<number> {
    const conn = await this.articles.conn('read');
    const authors = filter.authorId?.in;
    const hidden = filter.authorId?.notIn ?? [];
    const ids = filter.id?.in;
    const [row] = await conn<{ count: number }[]>`
      SELECT count(*)::int AS count FROM articles
      WHERE (${authors === undefined} OR author_id::text = ANY(${authors ?? []}::text[]))
        AND author_id::text <> ALL(${hidden}::text[])
        AND (${ids === undefined} OR id::text = ANY(${ids ?? []}::text[]))
    `;
    return row?.count ?? 0;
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
