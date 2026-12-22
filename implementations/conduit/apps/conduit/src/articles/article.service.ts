import type { Repository } from '@putnami/database';
import type { BlockService } from '../blocks';
import { conduitError, type UserService } from '../identity';
import { type Paging, pagingOf } from '../lib/paging';
import { inTransaction } from '../lib/transaction';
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

export interface ArticleQuery extends Paging {
  tag?: string;
  author?: string;
  favorited?: string;
}

export interface ArticleSearch extends Paging {
  /** An article matches when its title, its body or its author matches each word. */
  words: readonly string[];
  /** The authors whose username matches a word. */
  authors: readonly { word: string; userId: string }[];
  /** Orders by favorites plus this count of each article, highest first; without it, the newest come first. */
  popularity?: ReadonlyMap<string, number>;
}

export interface ArticleInput {
  title?: unknown;
  description?: unknown;
  body?: unknown;
  tagList?: unknown;
}

/** An article as its author wrote it. */
export type OwnArticle = Omit<Article, 'favorited' | 'favoritesCount' | 'author'>;

/** The ids behind a slug. */
export interface ArticleRef {
  id: string;
  slug: string;
  authorId: string;
}

/** Called with the id of each deleted article, in the transaction of its deletion. */
export type ArticleDeletedListener = (articleId: string) => Promise<void>;

/** A user who favorited an article, or no longer does. */
export interface FavoriteChange {
  userId: string;
  article: ArticleRef;
  favorited: boolean;
}

/** Called with each change of a favorite, in its transaction. */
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

/** Articles, their tags, favorites and the feed. The lists leave out the authors their viewer blocked. */
export class ArticleService {
  private readonly deletedListeners: ArticleDeletedListener[] = [];
  private readonly favoriteListeners: FavoriteListener[] = [];

  constructor(
    private readonly users: UserService,
    private readonly profiles: ProfileService,
    private readonly blocks: BlockService,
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

  /** Subscribes to new and removed favorites. */
  onFavoriteChange(listener: FavoriteListener): void {
    this.favoriteListeners.push(listener);
  }

  async list(query: ArticleQuery, viewerId?: string): Promise<ArticlePage> {
    const blocked = await this.blocks.blockedIds(viewerId);
    const filter: Filter = blocked.length > 0 ? { authorId: { notIn: blocked } } : {};
    if (query.author !== undefined) {
      const authorId = await this.profiles.idOf(query.author);
      if (!authorId || blocked.includes(authorId)) return { articles: [], articlesCount: 0 };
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
  async feed(viewerId: string, query: Paging): Promise<ArticlePage> {
    const blocked = await this.blocks.blockedIds(viewerId);
    const followed = (await this.profiles.followedIds(viewerId)).filter((id) => !blocked.includes(id));
    if (followed.length === 0) return { articles: [], articlesCount: 0 };
    return this.page({ authorId: { in: followed } }, query, viewerId);
  }

  /** The articles that match every word, whatever the case, among all the articles when there is no word. */
  async search(search: ArticleSearch, viewerId?: string): Promise<ArticlePage> {
    const { limit, offset } = pagingOf(search);
    const blocked = await this.blocks.blockedIds(viewerId);
    const conn = await this.articles.conn('read');
    // The ICU collation lowers accented letters too, whatever the locale of the database.
    const matches = conn`
      articles.author_id <> ALL(${blocked}::uuid[])
      AND NOT EXISTS (
        SELECT 1 FROM unnest(${[...search.words]}::text[]) AS searched (word)
        WHERE strpos(lower(articles.title COLLATE "und-x-icu"), lower(searched.word COLLATE "und-x-icu")) = 0
          AND strpos(lower(articles.body COLLATE "und-x-icu"), lower(searched.word COLLATE "und-x-icu")) = 0
          AND NOT EXISTS (
            SELECT 1
            FROM unnest(
              ${search.authors.map((author) => author.word)}::text[],
              ${search.authors.map((author) => author.userId)}::uuid[]
            ) AS matching (word, user_id)
            WHERE matching.word = searched.word AND matching.user_id = articles.author_id
          )
      )
    `;
    const { popularity } = search;
    const page = popularity
      ? conn<{ id: string }[]>`
          SELECT articles.id FROM articles
          LEFT JOIN (SELECT article_id, count(*) AS count FROM favorites GROUP BY article_id) AS favorited
            ON favorited.article_id = articles.id
          LEFT JOIN unnest(${[...popularity.keys()]}::uuid[], ${[...popularity.values()]}::int[]) AS extra (article_id, count)
            ON extra.article_id = articles.id
          WHERE ${matches}
          ORDER BY coalesce(favorited.count, 0) + coalesce(extra.count, 0) DESC, articles.created_at DESC, articles.id DESC
          LIMIT ${limit} OFFSET ${offset}
        `
      : conn<{ id: string }[]>`
          SELECT articles.id FROM articles WHERE ${matches}
          ORDER BY articles.created_at DESC, articles.id DESC
          LIMIT ${limit} OFFSET ${offset}
        `;
    const ids = (await page).map((row) => row.id);
    const [total] = await conn<{ count: number }[]>`SELECT count(*)::int AS count FROM articles WHERE ${matches}`;
    return { articles: await this.itemsByIds(ids, viewerId), articlesCount: total?.count ?? 0 };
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
    await inTransaction(async () => {
      await this.users.hold(authorId);
      const row = await this.articles.save({
        // A version 7 id grows with time: it orders the articles of one millisecond.
        id: Bun.randomUUIDv7(),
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
    await inTransaction(async () => {
      await this.users.hold(userId);
      await this.write(userId, slug, input);
    });
    return this.get(slug, userId);
  }

  private async write(userId: string, slug: string, input: ArticleInput): Promise<void> {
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
  }

  async delete(userId: string, slug: string): Promise<void> {
    const row = await this.ownedRow(userId, slug);
    await inTransaction(async () => {
      // The article goes first: its deletion waits for the favorites being written, which the listeners then see.
      await this.articles.delete({ id: row.id });
      for (const listener of this.deletedListeners) await listener(row.id);
    });
  }

  /** Favorites an article; 403 when its author blocked the user. */
  async favorite(userId: string, slug: string): Promise<Article> {
    const article = await this.openRef(userId, slug);
    await inTransaction(async () => {
      await this.users.hold(userId);
      await this.hold(article.id);
      const conn = await this.favorites.conn();
      const added = await conn`
        INSERT INTO favorites (user_id, article_id) VALUES (${userId}, ${article.id})
        ON CONFLICT DO NOTHING RETURNING article_id
      `;
      if (added.length > 0) await this.favoriteChanged({ userId, article, favorited: true });
    });
    return this.get(slug, userId);
  }

  async unfavorite(userId: string, slug: string): Promise<Article> {
    const article = await this.ref(slug);
    await inTransaction(async () => {
      const { success } = await this.favorites.delete({ userId, articleId: article.id });
      if (success) await this.favoriteChanged({ userId, article, favorited: false });
    });
    return this.get(slug, userId);
  }

  /** Every article of an author, with its body, oldest first. */
  async allBy(authorId: string): Promise<OwnArticle[]> {
    const conn = await this.articles.conn('read');
    const rows = await conn<OwnArticle[]>`
      SELECT slug, title, description, body, created_at, updated_at,
        ARRAY(SELECT tag FROM article_tags WHERE article_id = articles.id ORDER BY position) AS tag_list
      FROM articles WHERE author_id = ${authorId} ORDER BY created_at, id
    `;
    return rows.map(({ slug, title, description, body, tagList, createdAt, updatedAt }) => ({
      slug,
      title,
      description,
      body,
      tagList,
      createdAt: new Date(createdAt).toISOString(),
      updatedAt: new Date(updatedAt).toISOString(),
    }));
  }

  /** The slugs of all the articles a user favorited, oldest favorite first. */
  async favoriteSlugs(userId: string): Promise<string[]> {
    const conn = await this.favorites.conn('read');
    const rows = await conn<{ slug: string }[]>`
      SELECT articles.slug FROM favorites JOIN articles ON articles.id = favorites.article_id
      WHERE favorites.user_id = ${userId} ORDER BY favorites.created_at, favorites.article_id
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

  /**
   * Keeps an article from being deleted until the end of the transaction, so that what it writes about the article
   * does not outlive it. 404 when the article no longer exists.
   */
  async hold(articleId: string): Promise<void> {
    const conn = await this.articles.conn();
    const rows = await conn`SELECT id FROM articles WHERE id = ${articleId} FOR KEY SHARE`;
    if (rows.length === 0) throw conduitError(404, 'article', 'not found');
  }

  /** The id and author of an article the user may comment on and favorite; 403 when its author blocked them. */
  async openRef(userId: string, slug: string): Promise<ArticleRef> {
    const article = await this.ref(slug);
    if (await this.blocks.hasBlocked(article.authorId, userId)) throw conduitError(403, 'article', 'forbidden');
    return article;
  }

  /** Those of these article ids whose author the viewer did not block, in the order given. */
  async listedIds(ids: readonly string[], viewerId: string): Promise<string[]> {
    const blocked = await this.blocks.blockedIds(viewerId);
    if (ids.length === 0 || blocked.length === 0) return [...ids];
    const hidden = await this.articles.find({ id: { in: [...ids] }, authorId: { in: blocked } });
    const hiddenIds = new Set(hidden.map((row) => row.id));
    return ids.filter((id) => !hiddenIds.has(id));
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

  /** The slugs and titles of these article ids, by id. */
  async titlesOf(ids: readonly string[]): Promise<Map<string, Pick<Article, 'slug' | 'title'>>> {
    if (ids.length === 0) return new Map();
    const rows = await this.articles.find({ id: { in: [...new Set(ids)] } });
    return new Map(rows.map(({ id, slug, title }) => [id, { slug, title }]));
  }

  /** The slugs of these article ids, by id, however many they are. */
  async slugsOf(ids: readonly string[]): Promise<Map<string, string>> {
    const conn = await this.articles.conn('read');
    const rows = await conn<{ id: string; slug: string }[]>`
      SELECT id, slug FROM articles WHERE id = ANY(${[...new Set(ids)]}::uuid[])
    `;
    return new Map(rows.map((row) => [row.id, row.slug]));
  }

  /** Removes the articles of a deleted user with what is on them, and the user's favorites. */
  private async dropUser(userId: string): Promise<void> {
    const conn = await this.articles.conn();
    const deleted = await conn<{ id: string }[]>`DELETE FROM articles WHERE author_id = ${userId} RETURNING id`;
    for (const { id } of deleted) for (const listener of this.deletedListeners) await listener(id);
    await conn`DELETE FROM favorites WHERE user_id = ${userId}`;
  }

  private async favoriteChanged(change: FavoriteChange): Promise<void> {
    for (const listener of this.favoriteListeners) await listener(change);
  }

  private async page(filter: Filter, query: ArticleQuery, viewerId?: string): Promise<ArticlePage> {
    const { limit, offset } = pagingOf(query);
    const rows = await this.articles.find(filter, { orderBy: 'createdAt DESC, id DESC', limit, offset });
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
