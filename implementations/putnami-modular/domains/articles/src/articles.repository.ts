import { Repository } from '@putnami/database';
import { ArticlesTable } from './articles.table';

export interface ArticleRecord {
  id: number;
  slug: string;
  title: string;
  description: string;
  body: string;
  authorId: number;
  createdAt: Date;
  updatedAt: Date;
  tagList: string[];
  favoritesCount: number;
}

export interface ArticleQuery {
  tag?: string;
  authorId?: number;
  favoritedBy?: number;
  authorIds?: number[];
  limit: number;
  offset: number;
}

export class ArticlesRepository extends Repository<typeof ArticlesTable> {
  constructor() {
    super(ArticlesTable);
  }

  async insert(
    row: { slug: string; title: string; description: string; body: string; authorId: number },
    tags: string[],
  ): Promise<number> {
    const [created] = await this.sql<{ id: number }[]>`
      INSERT INTO articles (slug, title, description, body, author_id)
      VALUES (${row.slug}, ${row.title}, ${row.description}, ${row.body}, ${row.authorId})
      RETURNING id`;
    const id = (created as { id: number }).id;
    await this.replaceTags(id, tags);
    return id;
  }

  async patch(
    id: number,
    fields: { slug?: string; title?: string; description?: string; body?: string },
    tags?: string[],
  ): Promise<void> {
    const keys = Object.keys(fields) as (keyof typeof fields)[];
    if (keys.length > 0) {
      await this.sql`UPDATE articles SET ${this.sql(fields, ...keys)}, updated_at = clock_timestamp() WHERE id = ${id}`;
    } else {
      await this.sql`UPDATE articles SET updated_at = clock_timestamp() WHERE id = ${id}`;
    }
    if (tags) await this.replaceTags(id, tags);
  }

  async remove(id: number): Promise<void> {
    await this.sql`DELETE FROM articles WHERE id = ${id}`;
  }

  async idBySlug(slug: string): Promise<{ id: number; authorId: number } | undefined> {
    const conn = await this.conn('read');
    const [row] = await conn<
      { id: number; authorId: number }[]
    >`SELECT id, author_id FROM articles WHERE slug = ${slug}`;
    return row;
  }

  async slugExists(slug: string): Promise<boolean> {
    const conn = await this.conn('read');
    const [row] = await conn<{ n: number }[]>`SELECT count(*)::int AS n FROM articles WHERE slug = ${slug}`;
    return (row?.n ?? 0) > 0;
  }

  async byIds(ids: number[]): Promise<ArticleRecord[]> {
    if (ids.length === 0) return [];
    const conn = await this.conn('read');
    return conn<ArticleRecord[]>`
      SELECT a.*, ${this.tagsAndCount(conn)}
      FROM articles a WHERE a.id IN ${conn(ids)}`;
  }

  async search(q: ArticleQuery): Promise<{ rows: ArticleRecord[]; total: number }> {
    const conn = await this.conn('read');
    if (q.authorIds && q.authorIds.length === 0) return { rows: [], total: 0 };
    const where = conn`
      WHERE TRUE
      ${q.tag !== undefined ? conn`AND EXISTS (SELECT 1 FROM article_tags t WHERE t.article_id = a.id AND t.tag = ${q.tag})` : conn``}
      ${q.authorId !== undefined ? conn`AND a.author_id = ${q.authorId}` : conn``}
      ${q.favoritedBy !== undefined ? conn`AND EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${q.favoritedBy})` : conn``}
      ${q.authorIds ? conn`AND a.author_id IN ${conn(q.authorIds)}` : conn``}`;
    const [count] = await conn<{ n: number }[]>`SELECT count(*)::int AS n FROM articles a ${where}`;
    const rows = await conn<ArticleRecord[]>`
      SELECT a.id, a.slug, a.title, a.description, '' AS body, a.author_id, a.created_at, a.updated_at, ${this.tagsAndCount(conn)}
      FROM articles a ${where}
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT ${q.limit} OFFSET ${q.offset}`;
    return { rows, total: count?.n ?? 0 };
  }

  async favorite(userId: number, articleId: number): Promise<void> {
    await this.sql`INSERT INTO favorites (user_id, article_id) VALUES (${userId}, ${articleId}) ON CONFLICT DO NOTHING`;
  }

  async unfavorite(userId: number, articleId: number): Promise<void> {
    await this.sql`DELETE FROM favorites WHERE user_id = ${userId} AND article_id = ${articleId}`;
  }

  async favoritedAmong(userId: number, articleIds: number[]): Promise<Set<number>> {
    if (articleIds.length === 0) return new Set();
    const conn = await this.conn('read');
    const rows = await conn<{ articleId: number }[]>`
      SELECT article_id FROM favorites WHERE user_id = ${userId} AND article_id IN ${conn(articleIds)}`;
    return new Set(rows.map((row) => row.articleId));
  }

  async tags(): Promise<string[]> {
    const conn = await this.conn('read');
    const rows = await conn<{ tag: string }[]>`
      SELECT tag FROM article_tags GROUP BY tag ORDER BY count(*) DESC, tag ASC`;
    return rows.map((row) => row.tag);
  }

  private tagsAndCount(conn: Awaited<ReturnType<ArticlesRepository['conn']>>) {
    return conn`
      COALESCE((SELECT array_agg(t.tag ORDER BY t.position) FROM article_tags t WHERE t.article_id = a.id), ARRAY[]::text[]) AS tag_list,
      (SELECT count(*)::int FROM favorites f WHERE f.article_id = a.id) AS favorites_count`;
  }

  private async replaceTags(articleId: number, tags: string[]): Promise<void> {
    await this.sql`DELETE FROM article_tags WHERE article_id = ${articleId}`;
    for (const [position, tag] of tags.entries()) {
      await this
        .sql`INSERT INTO article_tags (article_id, tag, position) VALUES (${articleId}, ${tag}, ${position}) ON CONFLICT DO NOTHING`;
    }
  }
}
