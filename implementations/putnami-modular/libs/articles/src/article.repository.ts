import { Repository } from '@putnami/database';
import { type ArticleRow, ArticlesTable } from './articles.table';

/** The filters of an article list; every one is optional. */
export interface ArticleQuery {
  /** Only the articles of these authors (user ids). An empty list matches nothing. */
  authorIds?: readonly string[];
  tag?: string;
  /** Only the articles this user favorited. */
  favoritedBy?: string;
  limit: number;
  offset: number;
}

const toIso = (value: unknown): string => (value instanceof Date ? value : new Date(String(value))).toISOString();

/** The queries of the articles domain that the generic repository does not cover. */
export class ArticleRepository extends Repository<typeof ArticlesTable> {
  constructor() {
    super(ArticlesTable);
  }

  /** One page of articles, newest first, and the count of all that match. */
  async search(query: ArticleQuery): Promise<{ rows: ArticleRow[]; total: number }> {
    if (query.authorIds && query.authorIds.length === 0) return { rows: [], total: 0 };
    const authors = query.authorIds ? query.authorIds.join(',') : null;
    const tag = query.tag ?? null;
    const favoritedBy = query.favoritedBy ?? null;
    const conn = await this.conn('read');
    const rows = await conn<(ArticleRow & { total: number })[]>`
      SELECT a.id, a.slug, a.title, a.description, a.body, a.author_id, a.created_at, a.updated_at,
             COUNT(*) OVER ()::int AS total
      FROM articles a
      WHERE (${authors}::text IS NULL OR a.author_id = ANY (string_to_array(${authors}::text, ',')::uuid[]))
        AND (${tag}::text IS NULL OR EXISTS (SELECT 1 FROM article_tags t WHERE t.article_id = a.id AND t.tag = ${tag}::text))
        AND (${favoritedBy}::uuid IS NULL OR EXISTS (
          SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${favoritedBy}::uuid))
      ORDER BY a.created_at DESC, a.id
      LIMIT ${query.limit} OFFSET ${query.offset}`;
    let total = rows[0]?.total ?? 0;
    if (rows.length === 0 && query.offset > 0) {
      const [count] = await conn<{ total: number }[]>`
        SELECT COUNT(*)::int AS total FROM articles a
        WHERE (${authors}::text IS NULL OR a.author_id = ANY (string_to_array(${authors}::text, ',')::uuid[]))
          AND (${tag}::text IS NULL OR EXISTS (SELECT 1 FROM article_tags t WHERE t.article_id = a.id AND t.tag = ${tag}::text))
          AND (${favoritedBy}::uuid IS NULL OR EXISTS (
            SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${favoritedBy}::uuid))`;
      total = count?.total ?? 0;
    }
    return {
      rows: rows.map(({ total: _total, ...row }) => ({
        ...row,
        createdAt: toIso(row.createdAt),
        updatedAt: toIso(row.updatedAt),
      })),
      total,
    };
  }

  /** The favorites count of each article. */
  async favoriteCounts(articleIds: readonly string[]): Promise<Map<string, number>> {
    if (articleIds.length === 0) return new Map();
    const conn = await this.conn('read');
    const rows = await conn<{ articleId: string; count: number }[]>`
      SELECT article_id, COUNT(*)::int AS count FROM favorites
      WHERE article_id = ANY (string_to_array(${articleIds.join(',')}::text, ',')::uuid[])
      GROUP BY article_id`;
    return new Map(rows.map((row) => [row.articleId, row.count]));
  }

  /** Every tag in use, the most used first. */
  async allTags(): Promise<string[]> {
    const conn = await this.conn('read');
    const rows = await conn<{ tag: string }[]>`
      SELECT tag FROM article_tags GROUP BY tag ORDER BY COUNT(*) DESC, tag`;
    return rows.map((row) => row.tag);
  }
}
