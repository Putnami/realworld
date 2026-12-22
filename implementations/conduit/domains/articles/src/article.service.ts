import type { Repository } from '@putnami/database';
import { atomically, conduitError, type UserService } from 'identity';
import type { Profile, ProfileService } from 'profiles';
import type { ArticleRow, ArticlesTable, ArticleTagsTable, FavoritesTable } from './articles.tables';
import { type PageQuery, pageWindow } from './page-window';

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

export interface ArticleQuery extends PageQuery {
  tag?: string;
  author?: string;
  favorited?: string;
}

export interface ArticleSearch extends PageQuery {
  /** Each word appears in the title, the body or the author's username. */
  words: readonly string[];
  /** Orders by the favorites plus these points, by article id, highest first; the newest first without it. */
  popularity?: ReadonlyMap<string, number>;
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

/** What a link to an article shows. */
export interface ArticleHeading {
  slug: string;
  title: string;
}

/** An article as its author takes it away. */
export interface ExportedArticle {
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: string[];
  createdAt: string;
  updatedAt: string;
}

/** The articles a user wrote and the slugs of those they favorited, the oldest first. */
export interface ArticleExport {
  articles: ExportedArticle[];
  favorites: string[];
}

/** A user favorited an article (`favorited`), or took the favorite back. */
export interface FavoriteChange {
  userId: string;
  article: ArticleRef;
  favorited: boolean;
}

/** Called with the id of each deleted article, in the transaction that deletes it. */
export type ArticleDeletedListener = (articleId: string) => Promise<void>;

/** Called with each favorite added or removed, in the transaction that writes it. */
export type FavoriteListener = (change: FavoriteChange) => Promise<void>;

type Filter = { authorId?: { in?: string[]; notIn?: string[] }; id?: { in: string[] } };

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

/** Articles, their tags, favorites and the feed. */
export class ArticleService {
  private readonly deletedListeners: ArticleDeletedListener[] = [];
  private readonly favoriteListeners: FavoriteListener[] = [];

  constructor(
    private readonly users: UserService,
    private readonly profiles: ProfileService,
    private readonly articles: Repository<typeof ArticlesTable>,
    private readonly tags: Repository<typeof ArticleTagsTable>,
    private readonly favorites: Repository<typeof FavoritesTable>,
  ) {
    users.onDelete((userId) => this.dropUser(userId));
  }

  /** Subscribes to article deletions. */
  onDelete(listener: ArticleDeletedListener): void {
    this.deletedListeners.push(listener);
  }

  /** Subscribes to the favorites added and removed. */
  onFavorite(listener: FavoriteListener): void {
    this.favoriteListeners.push(listener);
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
  async feed(viewerId: string, query: PageQuery): Promise<ArticlePage> {
    const followed = await this.profiles.followedIds(viewerId);
    if (followed.length === 0) return { articles: [], articlesCount: 0 };
    return this.page({ authorId: { in: followed } }, query, viewerId);
  }

  /** The articles that match every word, in any case. */
  async search(query: ArticleSearch, viewerId?: string): Promise<ArticlePage> {
    const { limit, offset } = pageWindow(query);
    const blocked = await this.profiles.blockedIds(viewerId);
    const conn = await this.articles.conn('read');
    const words = await Promise.all(
      [...new Set(query.words)].map(async (word) => ({ word, authorIds: await this.profiles.idsNamedLike(word) })),
    );
    // The ICU collation folds the case of every letter; the database's own may fold ASCII only.
    let matches = conn`a.author_id <> ALL(${blocked}::uuid[])`;
    for (const { word, authorIds } of words) {
      matches = conn`${matches} AND (
        strpos(lower(a.title COLLATE "und-x-icu"), lower(${word} COLLATE "und-x-icu")) > 0
        OR strpos(lower(a.body COLLATE "und-x-icu"), lower(${word} COLLATE "und-x-icu")) > 0
        OR a.author_id = ANY(${authorIds}::uuid[])
      )`;
    }
    const { popularity } = query;
    const rows = await (popularity
      ? conn<{ id: string }[]>`
          SELECT a.id FROM articles a
          LEFT JOIN (SELECT article_id, count(*) AS points FROM favorites GROUP BY article_id) f ON f.article_id = a.id
          LEFT JOIN unnest(${[...popularity.keys()]}::uuid[], ${[...popularity.values()]}::int[])
            AS p (article_id, points) ON p.article_id = a.id
          WHERE ${matches}
          ORDER BY COALESCE(f.points, 0) + COALESCE(p.points, 0) DESC, a.created_at DESC, a.id DESC
          LIMIT ${limit} OFFSET ${offset}
        `
      : conn<{ id: string }[]>`
          SELECT a.id FROM articles a WHERE ${matches}
          ORDER BY a.created_at DESC, a.id DESC
          LIMIT ${limit} OFFSET ${offset}
        `);
    const [total] = await conn<{ count: number }[]>`
      SELECT count(*)::int AS count FROM articles a WHERE ${matches}
    `;
    const articles = await this.itemsByIds(
      rows.map((row) => row.id),
      viewerId,
    );
    return { articles, articlesCount: total?.count ?? 0 };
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
    const slug = slugify(String(input.title));
    await atomically(async () => {
      await this.users.holdSignedIn(authorId);
      const row = await this.articles.save({
        id: crypto.randomUUID(),
        slug,
        title: String(input.title).trim(),
        description: String(input.description).trim(),
        body: String(input.body),
        authorId,
        createdAt: now,
        updatedAt: now,
      });
      await this.writeTags(row.id, tagList);
    });
    return this.get(slug, authorId);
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
    await atomically(async () => {
      // `save` inserts a row that is missing: without the lock, it would bring a deleted article back.
      if (!(await this.lockRow(row.id))) throw conduitError(404, 'article', 'not found');
      await this.articles.save(next);
      if (tagList) {
        await this.tags.sql`DELETE FROM article_tags WHERE article_id = ${row.id}`;
        await this.writeTags(row.id, tagList);
      }
    });
    return this.get(row.slug, userId);
  }

  async delete(userId: string, slug: string): Promise<void> {
    const row = await this.ownedRow(userId, slug);
    await atomically(async () => {
      // Waits for the writers that hold the article with `lockedRef`: the listeners see what they wrote.
      if (await this.lockRow(row.id)) await this.dropArticle(row.id);
    });
  }

  /** Favorites an article; 403 when its author blocked the user. */
  async favorite(userId: string, slug: string): Promise<Article> {
    await atomically(async () => {
      await this.users.holdSignedIn(userId);
      const article = await this.openRef(slug, userId);
      const added = await this.favorites.sql`
        INSERT INTO favorites (user_id, article_id) VALUES (${userId}, ${article.id})
        ON CONFLICT DO NOTHING RETURNING article_id
      `;
      if (added.length > 0) await this.favoriteChanged({ userId, article, favorited: true });
    });
    return this.get(slug, userId);
  }

  async unfavorite(userId: string, slug: string): Promise<Article> {
    await atomically(async () => {
      const article = await this.lockedRef(slug);
      const { success } = await this.favorites.delete({ userId, articleId: article.id });
      if (success) await this.favoriteChanged({ userId, article, favorited: false });
    });
    return this.get(slug, userId);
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

  /** `ref`, for a transaction that writes about the article: it cannot be deleted before the transaction ends. */
  async lockedRef(slug: string): Promise<ArticleRef> {
    const [row] = await this.articles.sql<ArticleRef[]>`
      SELECT id, slug, author_id FROM articles WHERE slug = ${slug} FOR KEY SHARE
    `;
    if (!row) throw conduitError(404, 'article', 'not found');
    return row;
  }

  /** `lockedRef`, for a user who adds something to the article: 403 when its author blocked them. */
  async openRef(slug: string, userId: string): Promise<ArticleRef> {
    const article = await this.lockedRef(slug);
    if (await this.profiles.hasBlocked(article.authorId, userId)) throw conduitError(403, 'article', 'forbidden');
    return article;
  }

  /** These article ids, in the order given, without the articles of the authors the viewer blocks. */
  async unblockedIds(ids: readonly string[], viewerId: string): Promise<string[]> {
    const blocked = await this.profiles.blockedIds(viewerId);
    if (blocked.length === 0 || ids.length === 0) return [...ids];
    const rows = await this.articles.find({ id: { in: [...ids] }, authorId: { in: blocked } });
    const hidden = new Set(rows.map((row) => row.id));
    return ids.filter((id) => !hidden.has(id));
  }

  /** The slugs and titles of these articles, by article id. */
  async headingsOf(ids: readonly string[]): Promise<Map<string, ArticleHeading>> {
    if (ids.length === 0) return new Map();
    const rows = await this.articles.find({ id: { in: [...new Set(ids)] } });
    return new Map(rows.map(({ id, slug, title }) => [id, { slug, title }]));
  }

  /** The slugs of these articles, by article id, however many they are. */
  async slugsOf(ids: readonly string[]): Promise<Map<string, string>> {
    const conn = await this.articles.conn('read');
    const rows = await conn<{ id: string; slug: string }[]>`
      SELECT id, slug FROM articles WHERE id = ANY(${[...new Set(ids)]}::uuid[])
    `;
    return new Map(rows.map((row) => [row.id, row.slug]));
  }

  /** Every article the user wrote or favorited, those of the authors they block included. */
  async exportOf(userId: string): Promise<ArticleExport> {
    // A repository lists 1000 rows at most: an export has them all.
    const conn = await this.articles.conn('read');
    const [articles, favorites] = await Promise.all([
      conn<ExportedArticle[]>`
        SELECT a.slug, a.title, a.description, a.body, a.created_at, a.updated_at,
          ARRAY(SELECT t.tag FROM article_tags t WHERE t.article_id = a.id ORDER BY t.position) AS tag_list
        FROM articles a WHERE a.author_id = ${userId} ORDER BY a.created_at, a.id
      `,
      conn<{ slug: string }[]>`
        SELECT a.slug FROM favorites f JOIN articles a ON a.id = f.article_id
        WHERE f.user_id = ${userId} ORDER BY f.created_at, a.id
      `,
    ]);
    return {
      articles: articles.map((row) => ({
        slug: row.slug,
        title: row.title,
        description: row.description,
        body: row.body,
        tagList: [...row.tagList],
        createdAt: new Date(row.createdAt).toISOString(),
        updatedAt: new Date(row.updatedAt).toISOString(),
      })),
      favorites: favorites.map((row) => row.slug),
    };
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

  /** A page of the articles of the filter, without those of the authors the viewer blocks. */
  private async page(base: Filter, query: ArticleQuery, viewerId?: string): Promise<ArticlePage> {
    const { limit, offset } = pageWindow(query);
    const blocked = await this.profiles.blockedIds(viewerId);
    const filter = blocked.length > 0 ? { ...base, authorId: { ...base.authorId, notIn: blocked } } : base;
    const rows = await this.articles.find(filter, { orderBy: 'createdAt DESC', limit, offset });
    return { articles: await this.items(rows, viewerId), articlesCount: await this.count(filter) };
  }

  private async count(filter: Filter): Promise<number> {
    const conn = await this.articles.conn('read');
    const authors = filter.authorId?.in;
    const blocked = filter.authorId?.notIn ?? [];
    const ids = filter.id?.in;
    const [row] = await conn<{ count: number }[]>`
      SELECT count(*)::int AS count FROM articles
      WHERE (${authors === undefined} OR author_id::text = ANY(${authors ?? []}::text[]))
        AND author_id::text <> ALL(${blocked}::text[])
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

  /** Locks an article until the transaction ends; false when it no longer exists. */
  private async lockRow(id: string): Promise<boolean> {
    const rows = await this.articles.sql`SELECT id FROM articles WHERE id = ${id} FOR UPDATE`;
    return rows.length > 0;
  }

  /** Deletes a locked article: its tags and favorites go with it, the rest through the listeners. */
  private async dropArticle(id: string): Promise<void> {
    for (const listener of this.deletedListeners) await listener(id);
    await this.articles.sql`DELETE FROM articles WHERE id = ${id}`;
  }

  /** The articles of a deleted user, with what everyone has on them, and the favorites of the user. */
  private async dropUser(userId: string): Promise<void> {
    const own = await this.articles.sql<{ id: string }[]>`
      SELECT id FROM articles WHERE author_id = ${userId} ORDER BY id FOR UPDATE
    `;
    for (const { id } of own) await this.dropArticle(id);
    // Waits for the deletions of the articles the user favorited: they need these favorites last, after
    // the comments and notifications that this deletion needs next.
    await this.articles.sql`
      SELECT id FROM articles WHERE id IN (SELECT article_id FROM favorites WHERE user_id = ${userId})
      ORDER BY id FOR KEY SHARE
    `;
    await this.favorites.sql`DELETE FROM favorites WHERE user_id = ${userId}`;
  }

  private async favoriteChanged(change: FavoriteChange): Promise<void> {
    for (const listener of this.favoriteListeners) await listener(change);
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
