import type { InferTable, SqlClient } from '@putnami/database';
import { Column, DateIso, Int, Key, Repository, sqlSourceInline, Table } from '@putnami/database';

/** The articles table; its tags and favorites live in article_tags and favorites. */
export const ArticlesTable = Table('articles', {
  id: Key(Int),
  slug: Column(String),
  title: Column(String),
  description: Column(String),
  body: Column(String),
  authorId: Column(Int),
  createdAt: Column(DateIso),
  updatedAt: Column(DateIso),
});

export type ArticleRow = InferTable<typeof ArticlesTable>;

/** One article as a list or a page shows it, with its author and the viewer's flags. */
export interface ArticleRecord {
  id: number;
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: string[];
  createdAt: Date;
  updatedAt: Date;
  favorited: boolean;
  favoritesCount: number;
  authorUsername: string;
  authorBio: string | null;
  authorImage: string | null;
  authorFollowing: boolean;
}

export interface ArticleFilter {
  tag?: string;
  author?: string;
  favorited?: string;
  /** Only the articles of the authors this user follows. */
  feedOf?: number;
  /** Only the articles this user bookmarked, newest bookmark first. */
  bookmarkedBy?: number;
  slug?: string;
  limit?: number;
  offset?: number;
}

export class ArticlesRepository extends Repository<typeof ArticlesTable> {
  constructor() {
    super(ArticlesTable);
  }

  private where(sql: SqlClient, filter: ArticleFilter) {
    const conditions = [sql`TRUE`];
    if (filter.slug !== undefined) conditions.push(sql`a.slug = ${filter.slug}`);
    if (filter.tag !== undefined)
      conditions.push(sql`EXISTS (SELECT 1 FROM article_tags t WHERE t.article_id = a.id AND t.tag = ${filter.tag})`);
    if (filter.author !== undefined) conditions.push(sql`u.username = ${filter.author}`);
    if (filter.favorited !== undefined)
      conditions.push(
        sql`EXISTS (SELECT 1 FROM favorites f JOIN users fu ON fu.id = f.user_id WHERE f.article_id = a.id AND fu.username = ${filter.favorited})`,
      );
    if (filter.feedOf !== undefined)
      conditions.push(
        sql`EXISTS (SELECT 1 FROM follows fo WHERE fo.follower_id = ${filter.feedOf} AND fo.followee_id = a.author_id)`,
      );
    return conditions.reduce((acc, condition) => sql`${acc} AND ${condition}`);
  }

  async list(filter: ArticleFilter, viewerId: number | undefined): Promise<{ rows: ArticleRecord[]; count: number }> {
    const sql = await this.conn('read');
    const where = this.where(sql, filter);
    const viewer = viewerId ?? -1;
    const bookmarks =
      filter.bookmarkedBy === undefined
        ? sql``
        : sql`JOIN bookmarks b ON b.article_id = a.id AND b.user_id = ${filter.bookmarkedBy}`;
    const rows = await sql<ArticleRecord[]>`
      SELECT a.id, a.slug, a.title, a.description, a.body, a.created_at, a.updated_at,
        COALESCE((SELECT array_agg(t.tag ORDER BY t.position) FROM article_tags t WHERE t.article_id = a.id), '{}') AS tag_list,
        EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${viewer}) AS favorited,
        (SELECT count(*)::int FROM favorites f WHERE f.article_id = a.id) AS favorites_count,
        u.username AS author_username, u.bio AS author_bio, u.image AS author_image,
        EXISTS (SELECT 1 FROM follows fo WHERE fo.follower_id = ${viewer} AND fo.followee_id = u.id) AS author_following
      FROM articles a JOIN users u ON u.id = a.author_id ${bookmarks}
      WHERE ${where}
      ORDER BY ${filter.bookmarkedBy === undefined ? sql`` : sql`b.created_at DESC,`} a.created_at DESC, a.id DESC
      LIMIT ${filter.limit ?? 20} OFFSET ${filter.offset ?? 0}`;
    const [total] = await sql<{ count: number }[]>`
      SELECT count(*)::int AS count FROM articles a JOIN users u ON u.id = a.author_id ${bookmarks} WHERE ${where}`;
    return { rows, count: total?.count ?? 0 };
  }

  async insert(article: Omit<ArticleRow, 'id' | 'createdAt' | 'updatedAt'>): Promise<ArticleRow> {
    const [row] = await this.sql<ArticleRow[]>`
      INSERT INTO articles (slug, title, description, body, author_id)
      VALUES (${article.slug}, ${article.title}, ${article.description}, ${article.body}, ${article.authorId})
      RETURNING id, slug, title, description, body, author_id, created_at, updated_at`;
    return row as ArticleRow;
  }

  async update(
    id: number,
    changes: Partial<Pick<ArticleRow, 'slug' | 'title' | 'description' | 'body'>>,
  ): Promise<void> {
    const fields = Object.keys(changes) as (keyof typeof changes)[];
    if (fields.length > 0) {
      await this
        .sql`UPDATE articles SET ${this.sql(changes, ...fields)}, updated_at = clock_timestamp() WHERE id = ${id}`;
    } else {
      await this.sql`UPDATE articles SET updated_at = clock_timestamp() WHERE id = ${id}`;
    }
  }

  async replaceTags(articleId: number, tags: string[]): Promise<void> {
    await this.sql`DELETE FROM article_tags WHERE article_id = ${articleId}`;
    for (const [position, tag] of tags.entries()) {
      await this.sql`INSERT INTO article_tags (article_id, tag, position) VALUES (${articleId}, ${tag}, ${position})`;
    }
  }

  async remove(id: number): Promise<void> {
    await this.sql`DELETE FROM articles WHERE id = ${id}`;
  }

  async favorite(userId: number, articleId: number, on: boolean): Promise<void> {
    if (on) {
      await this
        .sql`INSERT INTO favorites (user_id, article_id) VALUES (${userId}, ${articleId}) ON CONFLICT DO NOTHING`;
    } else {
      await this.sql`DELETE FROM favorites WHERE user_id = ${userId} AND article_id = ${articleId}`;
    }
  }

  /** Every tag in use, the most recently used first. */
  async tags(limit?: number): Promise<string[]> {
    const sql = await this.conn('read');
    const rows = await sql<{ tag: string }[]>`
      SELECT t.tag FROM article_tags t JOIN articles a ON a.id = t.article_id
      GROUP BY t.tag ORDER BY max(a.created_at) DESC, t.tag
      ${limit === undefined ? sql`` : sql`LIMIT ${limit}`}`;
    return rows.map((row) => row.tag);
  }
}

export const articlesMigrations = {
  name: 'articles-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'conduit-2-articles',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20260101000100-create-articles',
          sql: `CREATE TABLE articles (
            id SERIAL PRIMARY KEY,
            slug TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            body TEXT NOT NULL,
            author_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
          );
          CREATE INDEX articles_created_at ON articles (created_at DESC);
          CREATE TABLE article_tags (
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            tag TEXT NOT NULL,
            position INT NOT NULL,
            PRIMARY KEY (article_id, tag)
          );
          CREATE INDEX article_tags_tag ON article_tags (tag);
          CREATE TABLE favorites (
            user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            PRIMARY KEY (user_id, article_id)
          );`,
          down: 'DROP TABLE favorites; DROP TABLE article_tags; DROP TABLE articles;',
        },
      ],
    }),
  ],
};
