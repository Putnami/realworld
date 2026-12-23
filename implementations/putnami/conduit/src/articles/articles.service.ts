import type { Repository } from '@putnami/database';
import { forbidden, invalidField, notFound } from '../lib';
import { required } from '../users';
import type { ArticleRow, ArticlesTable, FavoritesTable } from './articles.table';
import { slugify } from './slug';

/** The `article` of the RealWorld API, as the viewer sees it. */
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
  author: { username: string; bio: string | null; image: string | null; following: boolean };
}

/** An article of a list: the API leaves the body out. */
export type ArticlePreview = Omit<Article, 'body'>;

export interface ArticleFilters {
  tag?: string;
  author?: string;
  favorited?: string;
  /** Only the articles of the authors this user follows. */
  feedOf?: number;
  limit?: number;
  offset?: number;
}

export interface ArticleInput {
  title?: unknown;
  description?: unknown;
  body?: unknown;
  tagList?: unknown;
}

interface ArticleViewRow {
  id: number;
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: string[];
  createdAt: Date | string;
  updatedAt: Date | string;
  favorited: boolean;
  favoritesCount: number;
  authorUsername: string;
  authorBio: string | null;
  authorImage: string | null;
  following: boolean;
  total?: number;
}

const iso = (value: Date | string) => (value instanceof Date ? value : new Date(value)).toISOString();

function toArticle(row: ArticleViewRow): Article {
  return {
    slug: row.slug,
    title: row.title,
    description: row.description,
    body: row.body,
    tagList: row.tagList ?? [],
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
    favorited: row.favorited,
    favoritesCount: Number(row.favoritesCount),
    author: {
      username: row.authorUsername,
      bio: row.authorBio,
      image: row.authorImage,
      following: row.following,
    },
  };
}

function toPreview(row: ArticleViewRow): ArticlePreview {
  const { body: _body, ...preview } = toArticle(row);
  return preview;
}

function tagsOf(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== 'string'))
    throw invalidField('tagList', 'is invalid');
  const tags = (value as string[]).map((tag) => tag.trim()).filter(Boolean);
  return [...new Set(tags)];
}

/** Articles, their tags and favorites. */
export class ArticleService {
  constructor(
    private readonly articles: Repository<typeof ArticlesTable>,
    private readonly favorites: Repository<typeof FavoritesTable>,
  ) {}

  /** The selected columns of an article as `viewer` sees it, `a` the article, `u` its author. */
  private view(viewer: number) {
    const sql = this.articles.sql;
    return sql`
      a.id, a.slug, a.title, a.description, a.body, a.tag_list, a.created_at, a.updated_at,
      u.username AS author_username, u.bio AS author_bio, u.image AS author_image,
      (SELECT COUNT(*)::int FROM favorites f WHERE f.article_id = a.id) AS favorites_count,
      EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${viewer}) AS favorited,
      EXISTS (SELECT 1 FROM follows fo WHERE fo.followee_id = a.author_id AND fo.follower_id = ${viewer}) AS following`;
  }

  async list(
    filters: ArticleFilters,
    viewerId?: number,
  ): Promise<{ articles: ArticlePreview[]; articlesCount: number }> {
    const sql = this.articles.sql;
    const viewer = viewerId ?? 0;
    const limit = Math.min(Math.max(Math.trunc(filters.limit ?? 20), 0), 100);
    const offset = Math.max(Math.trunc(filters.offset ?? 0), 0);
    const where = sql`
      (${filters.tag ?? null}::text IS NULL OR ${filters.tag ?? null}::text = ANY (a.tag_list))
      AND (${filters.author ?? null}::text IS NULL OR u.username = ${filters.author ?? null})
      AND (${filters.favorited ?? null}::text IS NULL OR EXISTS (
        SELECT 1 FROM favorites f JOIN users fu ON fu.id = f.user_id
        WHERE f.article_id = a.id AND fu.username = ${filters.favorited ?? null}))
      AND (${filters.feedOf ?? null}::int IS NULL OR EXISTS (
        SELECT 1 FROM follows fo WHERE fo.followee_id = a.author_id AND fo.follower_id = ${filters.feedOf ?? null}))`;
    const rows = await sql<ArticleViewRow[]>`
      SELECT ${this.view(viewer)}, COUNT(*) OVER ()::int AS total
      FROM articles a JOIN users u ON u.id = a.author_id
      WHERE ${where}
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT ${limit} OFFSET ${offset}`;
    let articlesCount = rows[0]?.total ?? 0;
    if (rows.length === 0 && offset > 0) {
      const [count] = await sql<{ total: number }[]>`
        SELECT COUNT(*)::int AS total FROM articles a JOIN users u ON u.id = a.author_id WHERE ${where}`;
      articlesCount = count?.total ?? 0;
    }
    return { articles: rows.map(toPreview), articlesCount };
  }

  async get(slug: string, viewerId?: number): Promise<Article> {
    const sql = this.articles.sql;
    const [row] = await sql<ArticleViewRow[]>`
      SELECT ${this.view(viewerId ?? 0)} FROM articles a JOIN users u ON u.id = a.author_id WHERE a.slug = ${slug}`;
    if (!row) throw notFound('article');
    return toArticle(row);
  }

  async create(authorId: number, input: ArticleInput): Promise<Article> {
    const title = required(input.title, 'title').trim();
    const description = required(input.description, 'description').trim();
    const body = required(input.body, 'body');
    const tagList = tagsOf(input.tagList);
    const slug = await this.freeSlug(title);
    await this.articles.sql`
      INSERT INTO articles (slug, title, description, body, tag_list, author_id)
      VALUES (${slug}, ${title}, ${description}, ${body}, ${tagList}::text[], ${authorId})`;
    return this.get(slug, authorId);
  }

  async update(slug: string, userId: number, input: ArticleInput): Promise<Article> {
    const article = await this.owned(slug, userId);
    const next: ArticleRow = { ...article };
    if (input.title !== undefined) {
      next.title = required(input.title, 'title').trim();
      if (next.title !== article.title) next.slug = await this.freeSlug(next.title, article.id);
    }
    if (input.description !== undefined) next.description = required(input.description, 'description').trim();
    if (input.body !== undefined) next.body = required(input.body, 'body');
    if (input.tagList === null) throw invalidField('tagList', 'is invalid');
    if (input.tagList !== undefined) next.tagList = tagsOf(input.tagList);
    await this.articles.sql`
      UPDATE articles SET slug = ${next.slug}, title = ${next.title}, description = ${next.description},
        body = ${next.body}, tag_list = ${next.tagList}::text[], updated_at = clock_timestamp()
      WHERE id = ${article.id}`;
    return this.get(next.slug, userId);
  }

  async remove(slug: string, userId: number): Promise<void> {
    const article = await this.owned(slug, userId);
    await this.articles.delete({ id: article.id });
  }

  async favorite(slug: string, userId: number, favorite: boolean): Promise<Article> {
    const article = await this.articles.findOne({ slug });
    if (!article) throw notFound('article');
    if (favorite) await this.favorites.save({ userId, articleId: article.id });
    else await this.favorites.delete({ userId, articleId: article.id });
    return this.get(slug, userId);
  }

  async tags(): Promise<string[]> {
    const rows = await this.articles.sql<{ tag: string }[]>`
      SELECT tag FROM articles, unnest(tag_list) AS tag GROUP BY tag ORDER BY COUNT(*) DESC, tag LIMIT 50`;
    return rows.map((row) => row.tag);
  }

  /** The article of this slug, which this user must have written. */
  async owned(slug: string, userId: number): Promise<ArticleRow> {
    const article = await this.articles.findOne({ slug });
    if (!article) throw notFound('article');
    if (article.authorId !== userId) throw forbidden('article');
    return article;
  }

  private async freeSlug(title: string, exceptId?: number): Promise<string> {
    const base = slugify(title);
    let slug = base;
    for (let n = 2; ; n++) {
      const existing = await this.articles.findOne({ slug });
      if (!existing || existing.id === exceptId) return slug;
      slug = `${base}-${n}`;
    }
  }
}
