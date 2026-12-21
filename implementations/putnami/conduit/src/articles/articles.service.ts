import { database } from '@putnami/database';
import { forbidden, notFound } from '../lib/errors';
import type { Profile } from '../users/users.service';

/** An article as the API answers it; a list leaves `body` out. */
export interface Article {
  slug: string;
  title: string;
  description: string;
  body?: string;
  tagList: string[];
  createdAt: string;
  updatedAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: Profile;
}

export interface ArticleList {
  articles: Article[];
  articlesCount: number;
}

export interface ArticleFilters {
  tag?: string | undefined;
  author?: string | undefined;
  favorited?: string | undefined;
  /** Only the articles of the users the viewer follows. */
  feed?: boolean;
  limit: number;
  offset: number;
}

export interface ArticleInput {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

type Db = Awaited<ReturnType<typeof database>>;

/** A user id no one has, for the queries of an anonymous viewer. */
const NO_VIEWER = '00000000-0000-0000-0000-000000000000';

interface ArticleRow {
  id: number;
  slug: string;
  title: string;
  description: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
  authorId: string;
  username: string;
  bio: string | null;
  image: string | null;
  tagList: string[] | null;
  favoritesCount: number;
  favorited: boolean;
  following: boolean;
}

/** A URL slug of a title, made unique with a short random suffix. */
export function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const suffix = crypto.randomUUID().slice(0, 8);
  return base ? `${base}-${suffix}` : suffix;
}

/** The articles domain: articles, their tags, favorites and the feed. */
export class ArticleService {
  async list(filters: ArticleFilters, viewer: string | null): Promise<ArticleList> {
    const db = await database();
    const me = viewer ?? NO_VIEWER;
    const where = db`
      WHERE (${filters.tag ?? null}::text IS NULL OR EXISTS (SELECT 1 FROM article_tags t WHERE t.article_id = a.id AND t.tag = ${filters.tag ?? null}))
        AND (${filters.author ?? null}::text IS NULL OR u.username = ${filters.author ?? null})
        AND (${filters.favorited ?? null}::text IS NULL OR EXISTS (
          SELECT 1 FROM favorites f JOIN users fu ON fu.id = f.user_id WHERE f.article_id = a.id AND fu.username = ${filters.favorited ?? null}))
        AND (${filters.feed ? 1 : 0}::int = 0 OR EXISTS (SELECT 1 FROM follows fo WHERE fo.follower_id = ${me} AND fo.followee_id = a.author_id))`;
    const [count] = await db<{ count: number }[]>`
      SELECT COUNT(*)::int AS count FROM articles a JOIN users u ON u.id = a.author_id ${where}`;
    const rows = await db<ArticleRow[]>`
      ${this.select(db, me)} ${where}
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT ${filters.limit} OFFSET ${filters.offset}`;
    return { articles: rows.map((row) => this.toArticle(row, false)), articlesCount: count?.count ?? 0 };
  }

  async get(slug: string, viewer: string | null): Promise<Article> {
    return this.toArticle(await this.row(slug, viewer), true);
  }

  async create(authorId: string, input: ArticleInput): Promise<Article> {
    const db = await database();
    const [created] = await db<{ slug: string; id: number }[]>`
      INSERT INTO articles (slug, title, description, body, author_id)
      VALUES (${slugify(input.title)}, ${input.title}, ${input.description}, ${input.body}, ${authorId})
      RETURNING id, slug`;
    if (!created) throw new Error('The article was not created');
    await this.setTags(created.id, input.tagList);
    return this.get(created.slug, authorId);
  }

  async update(slug: string, viewer: string, changes: Partial<ArticleInput>): Promise<Article> {
    const current = await this.owned(slug, viewer, 'article');
    const db = await database();
    const title = changes.title ?? current.title;
    const nextSlug = changes.title && changes.title !== current.title ? slugify(changes.title) : current.slug;
    await db`
      UPDATE articles SET slug = ${nextSlug}, title = ${title},
        description = ${changes.description ?? current.description}, body = ${changes.body ?? current.body},
        updated_at = clock_timestamp()
      WHERE id = ${current.id}`;
    if (changes.tagList) await this.setTags(current.id, changes.tagList);
    return this.get(nextSlug, viewer);
  }

  async remove(slug: string, viewer: string): Promise<void> {
    const current = await this.owned(slug, viewer, 'article');
    const db = await database();
    await db`DELETE FROM articles WHERE id = ${current.id}`;
  }

  async favorite(slug: string, viewer: string, favorite: boolean): Promise<Article> {
    const current = await this.row(slug, viewer);
    const db = await database();
    if (favorite) {
      await db`INSERT INTO favorites (user_id, article_id) VALUES (${viewer}, ${current.id}) ON CONFLICT DO NOTHING`;
    } else {
      await db`DELETE FROM favorites WHERE user_id = ${viewer} AND article_id = ${current.id}`;
    }
    return this.get(slug, viewer);
  }

  /** The id of the article of this slug, or a 404. */
  async idOf(slug: string): Promise<number> {
    const db = await database();
    const [row] = await db<{ id: number }[]>`SELECT id FROM articles WHERE slug = ${slug}`;
    if (!row) throw notFound('article');
    return row.id;
  }

  async tags(): Promise<string[]> {
    const db = await database();
    const rows = await db<{ tag: string }[]>`
      SELECT tag FROM article_tags GROUP BY tag ORDER BY MAX(article_id) DESC, tag ASC LIMIT 20`;
    return rows.map((row) => row.tag);
  }

  private async owned(slug: string, viewer: string, field: string): Promise<ArticleRow> {
    const current = await this.row(slug, viewer);
    if (current.authorId !== viewer) throw forbidden(field);
    return current;
  }

  private async row(slug: string, viewer: string | null): Promise<ArticleRow> {
    const db = await database();
    const [row] = await db<ArticleRow[]>`${this.select(db, viewer ?? NO_VIEWER)} WHERE a.slug = ${slug}`;
    if (!row) throw notFound('article');
    return row;
  }

  private async setTags(articleId: number, tags: string[]): Promise<void> {
    const db = await database();
    await db`DELETE FROM article_tags WHERE article_id = ${articleId}`;
    for (const [position, tag] of tags.entries()) {
      await db`INSERT INTO article_tags (article_id, tag, position) VALUES (${articleId}, ${tag}, ${position}) ON CONFLICT DO NOTHING`;
    }
  }

  /** The columns of an article, its author, tags and counts, as `me` sees them. */
  private select(db: Db, me: string) {
    return db`
      SELECT a.id, a.slug, a.title, a.description, a.body, a.created_at, a.updated_at, a.author_id,
        u.username, u.bio, u.image,
        ARRAY(SELECT t.tag FROM article_tags t WHERE t.article_id = a.id ORDER BY t.position) AS tag_list,
        (SELECT COUNT(*)::int FROM favorites f WHERE f.article_id = a.id) AS favorites_count,
        EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${me}) AS favorited,
        EXISTS (SELECT 1 FROM follows fo WHERE fo.follower_id = ${me} AND fo.followee_id = a.author_id) AS following
      FROM articles a JOIN users u ON u.id = a.author_id`;
  }

  private toArticle(row: ArticleRow, withBody: boolean): Article {
    const article: Article = {
      slug: row.slug,
      title: row.title,
      description: row.description,
      tagList: row.tagList ?? [],
      createdAt: new Date(row.createdAt).toISOString(),
      updatedAt: new Date(row.updatedAt).toISOString(),
      favorited: row.favorited,
      favoritesCount: row.favoritesCount,
      author: { username: row.username, bio: row.bio, image: row.image, following: row.following },
    };
    if (withBody) article.body = row.body;
    return article;
  }
}
