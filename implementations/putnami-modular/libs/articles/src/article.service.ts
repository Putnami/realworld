import type { Repository } from '@putnami/database';
import { forbidden, invalid, isBlank, notFound, type PageRequest } from 'kernel';
import type { Profile, ProfileService } from 'profiles';
import type { ArticleRow, ArticlesTable, ArticleTagsTable, FavoritesTable } from './articles.table';

/** An article in a list: everything but its body. */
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

export interface ArticleFilters {
  tag?: string | null;
  author?: string | null;
  favorited?: string | null;
}

export interface ArticleInput {
  title?: string | null;
  description?: string | null;
  body?: string | null;
  tagList?: string[] | null;
}

/** Called with the id of an article about to be deleted, inside the deletion. */
export type ArticleDeletionListener = (articleId: string) => Promise<void>;

const NIL = '00000000-0000-0000-0000-000000000000';

const slugify = (title: string) =>
  title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'article';

const cleanTags = (tags: readonly string[]) => [...new Set(tags.map((t) => String(t).trim()).filter((t) => t !== ''))];

/** Articles, tags, favorites and the feed. */
export class ArticleService {
  private readonly deletionListeners: ArticleDeletionListener[] = [];

  constructor(
    private readonly articles: Repository<typeof ArticlesTable>,
    private readonly tags: Repository<typeof ArticleTagsTable>,
    private readonly favorites: Repository<typeof FavoritesTable>,
    private readonly profiles: ProfileService,
  ) {}

  /** Lets another domain clean what it keeps of an article when the article goes. */
  onDelete(listener: ArticleDeletionListener): void {
    this.deletionListeners.push(listener);
  }

  async list(filters: ArticleFilters, page: PageRequest, viewerId?: string): Promise<ArticleList> {
    const authorId = filters.author ? ((await this.profiles.userIdOf(filters.author)) ?? NIL) : null;
    const favoritedBy = filters.favorited ? ((await this.profiles.userIdOf(filters.favorited)) ?? NIL) : null;
    const tag = filters.tag || null;
    const conn = await this.articles.conn('read');
    const where = (q: typeof conn) => q`
      (${tag}::text IS NULL OR EXISTS (SELECT 1 FROM article_tags t WHERE t.article_id = a.id AND t.tag = ${tag}))
      AND (${authorId}::uuid IS NULL OR a.author_id = ${authorId}::uuid)
      AND (${favoritedBy}::uuid IS NULL OR EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${favoritedBy}::uuid))`;
    const [count] = await conn<{ n: number }[]>`SELECT count(*)::int AS n FROM articles a WHERE ${where(conn)}`;
    const rows = await conn<{ id: string }[]>`
      SELECT a.id FROM articles a WHERE ${where(conn)}
      ORDER BY a.created_at DESC, a.id LIMIT ${page.limit} OFFSET ${page.offset}`;
    return {
      articles: await this.summaries(
        rows.map((r) => r.id),
        viewerId,
      ),
      articlesCount: count?.n ?? 0,
    };
  }

  async feed(viewerId: string, page: PageRequest): Promise<ArticleList> {
    const followees = await this.profiles.followeeIds(viewerId);
    if (followees.length === 0) return { articles: [], articlesCount: 0 };
    const ids = followees.join(',');
    const conn = await this.articles.conn('read');
    const [count] = await conn<{ n: number }[]>`
      SELECT count(*)::int AS n FROM articles WHERE author_id = ANY(string_to_array(${ids}, ',')::uuid[])`;
    const rows = await conn<{ id: string }[]>`
      SELECT id FROM articles WHERE author_id = ANY(string_to_array(${ids}, ',')::uuid[])
      ORDER BY created_at DESC, id LIMIT ${page.limit} OFFSET ${page.offset}`;
    return {
      articles: await this.summaries(
        rows.map((r) => r.id),
        viewerId,
      ),
      articlesCount: count?.n ?? 0,
    };
  }

  async get(slug: string, viewerId?: string): Promise<Article> {
    return this.view(await this.bySlug(slug), viewerId);
  }

  async create(authorId: string, input: ArticleInput): Promise<Article> {
    if (isBlank(input.title)) throw invalid('title', "can't be blank");
    if (isBlank(input.description)) throw invalid('description', "can't be blank");
    if (isBlank(input.body)) throw invalid('body', "can't be blank");
    if (input.tagList !== undefined && input.tagList !== null && !Array.isArray(input.tagList))
      throw invalid('tagList', 'must be a list');
    const title = (input.title as string).trim();
    const row = await this.articles.save({
      id: crypto.randomUUID(),
      slug: `${slugify(title)}-${crypto.randomUUID().slice(0, 8)}`,
      title,
      description: (input.description as string).trim(),
      body: input.body as string,
      authorId,
    } as ArticleRow);
    await this.replaceTags(row.id, input.tagList ?? []);
    return this.view(row, authorId);
  }

  async update(userId: string, slug: string, input: ArticleInput): Promise<Article> {
    const row = await this.bySlug(slug);
    if (row.authorId !== userId) throw forbidden('article');
    for (const field of ['title', 'description', 'body'] as const) {
      if (field in input && isBlank(input[field])) throw invalid(field, "can't be blank");
    }
    if ('tagList' in input && !Array.isArray(input.tagList)) throw invalid('tagList', 'must be a list');
    const next = {
      title: input.title?.trim() ?? row.title,
      description: input.description?.trim() ?? row.description,
      body: input.body ?? row.body,
    };
    await this.articles.sql`
      UPDATE articles SET title = ${next.title}, description = ${next.description}, body = ${next.body},
        updated_at = clock_timestamp() WHERE id = ${row.id}`;
    if (Array.isArray(input.tagList)) await this.replaceTags(row.id, input.tagList);
    return this.get(slug, userId);
  }

  async delete(userId: string, slug: string): Promise<void> {
    const row = await this.bySlug(slug);
    if (row.authorId !== userId) throw forbidden('article');
    for (const listener of this.deletionListeners) await listener(row.id);
    await this.articles.delete({ id: row.id });
  }

  async favorite(userId: string, slug: string): Promise<Article> {
    const row = await this.bySlug(slug);
    await this.articles.sql`
      INSERT INTO favorites (user_id, article_id) VALUES (${userId}, ${row.id}) ON CONFLICT DO NOTHING`;
    return this.view(row, userId);
  }

  async unfavorite(userId: string, slug: string): Promise<Article> {
    const row = await this.bySlug(slug);
    await this.favorites.delete({ userId, articleId: row.id });
    return this.view(row, userId);
  }

  /** Every tag in use, the most used first. */
  async allTags(): Promise<string[]> {
    const conn = await this.tags.conn('read');
    const rows = await conn<{ tag: string }[]>`
      SELECT tag FROM article_tags GROUP BY tag ORDER BY count(*) DESC, max(article_id::text), tag`;
    return rows.map((r) => r.tag);
  }

  /** The id of an article, for the domains that hang data off it; 404 when there is none. */
  async idOf(slug: string): Promise<string> {
    return (await this.bySlug(slug)).id;
  }

  /** Summaries of articles by id, in the order given, as the viewer sees them. */
  async summaries(ids: readonly string[], viewerId?: string): Promise<ArticleSummary[]> {
    if (ids.length === 0) return [];
    const rows = await this.articles.find({ id: { in: [...ids] } });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const ordered = ids.map((id) => byId.get(id)).filter((r): r is ArticleRow => r !== undefined);
    const views = await this.views(ordered, viewerId);
    return views.map(({ body: _body, ...summary }) => summary);
  }

  private async bySlug(slug: string): Promise<ArticleRow> {
    const row = await this.articles.findOne({ slug });
    if (!row) throw notFound('article');
    return row;
  }

  private async view(row: ArticleRow, viewerId?: string): Promise<Article> {
    const [article] = await this.views([row], viewerId);
    return article as Article;
  }

  private async views(rows: readonly ArticleRow[], viewerId?: string): Promise<Article[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id).join(',');
    const conn = await this.articles.conn();
    const tagRows = await conn<{ articleId: string; tag: string }[]>`
      SELECT article_id AS "articleId", tag FROM article_tags WHERE article_id = ANY(string_to_array(${ids}, ',')::uuid[])
      ORDER BY position`;
    const favRows = await conn<{ articleId: string; n: number; mine: boolean }[]>`
      SELECT article_id AS "articleId", count(*)::int AS n, bool_or(user_id = ${viewerId ?? NIL}::uuid) AS mine
      FROM favorites WHERE article_id = ANY(string_to_array(${ids}, ',')::uuid[]) GROUP BY article_id`;
    const authors = await this.profiles.profilesOf(
      rows.map((r) => r.authorId),
      viewerId,
    );
    const tags = new Map<string, string[]>();
    for (const t of tagRows) tags.set(t.articleId, [...(tags.get(t.articleId) ?? []), t.tag]);
    const favs = new Map(favRows.map((f) => [f.articleId, f]));
    return rows.map((r) => ({
      slug: r.slug,
      title: r.title,
      description: r.description,
      body: r.body,
      tagList: tags.get(r.id) ?? [],
      createdAt: new Date(r.createdAt).toISOString(),
      updatedAt: new Date(r.updatedAt).toISOString(),
      favorited: favs.get(r.id)?.mine ?? false,
      favoritesCount: favs.get(r.id)?.n ?? 0,
      author: authors.get(r.authorId) ?? { username: 'unknown', bio: null, image: null, following: false },
    }));
  }

  private async replaceTags(articleId: string, tagList: readonly string[]) {
    await this.tags.sql`DELETE FROM article_tags WHERE article_id = ${articleId}`;
    const tags = cleanTags(tagList);
    for (const [position, tag] of tags.entries()) {
      await this.tags.save({ articleId, tag, position });
    }
  }
}
