import { Column, DateIso, Key, Repository, sqlSourceInline, Table, Uuid } from '@putnami/database';
import { iso } from 'kernel';

/** The articles table, owned by the articles domain with its tags and favorites. */
export const ArticlesTable = Table('articles', {
  id: Key(Uuid),
  slug: Column(String),
  title: Column(String),
  description: Column(String),
  body: Column(String),
  authorId: Column(Uuid),
  createdAt: Column(DateIso, { default: 'now()' }),
  updatedAt: Column(DateIso, { default: 'now()' }),
});

export const articlesMigrations = {
  name: 'articles-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'articles',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261217000200-create-articles',
          sql: `CREATE TABLE articles (
            id UUID PRIMARY KEY,
            slug TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            body TEXT NOT NULL,
            author_id UUID NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE INDEX articles_author_idx ON articles (author_id);
          CREATE INDEX articles_created_idx ON articles (created_at DESC);
          CREATE TABLE article_tags (
            article_id UUID NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
            tag TEXT NOT NULL,
            position INT NOT NULL,
            PRIMARY KEY (article_id, tag)
          );
          CREATE INDEX article_tags_tag_idx ON article_tags (tag);
          CREATE TABLE favorites (
            user_id UUID NOT NULL,
            article_id UUID NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (user_id, article_id)
          );
          CREATE INDEX favorites_article_idx ON favorites (article_id);`,
          down: 'DROP TABLE favorites; DROP TABLE article_tags; DROP TABLE articles;',
        },
      ],
    }),
  ],
};

/** An article row with what its lists need: tags, favorites, the viewer's favorite. */
export interface ArticleRecord {
  id: string;
  slug: string;
  title: string;
  description: string;
  body: string;
  authorId: string;
  createdAt: string;
  updatedAt: string;
  tagList: string[];
  favoritesCount: number;
  favorited: boolean;
}

export interface ArticleQuery {
  tag?: string;
  authorId?: string;
  favoritedBy?: string;
  /** Restrict to these authors (the feed); an empty list matches nothing. */
  authorIds?: string[];
  limit: number;
  offset: number;
}

interface RawArticle extends Omit<ArticleRecord, 'createdAt' | 'updatedAt' | 'tagList'> {
  createdAt: unknown;
  updatedAt: unknown;
  tagList: string[] | null;
  total?: number;
}

const toRecord = (row: RawArticle): ArticleRecord => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  description: row.description,
  body: row.body,
  authorId: row.authorId,
  createdAt: iso(row.createdAt),
  updatedAt: iso(row.updatedAt),
  tagList: [...(row.tagList ?? [])],
  favoritesCount: Number(row.favoritesCount),
  favorited: Boolean(row.favorited),
});

/** The repository of the articles domain's tables, private to its module. */
export class ArticleRepository extends Repository<typeof ArticlesTable> {
  constructor() {
    super(ArticlesTable);
  }

  async bySlug(slug: string, viewerId?: string): Promise<ArticleRecord | undefined> {
    const conn = await this.conn('read');
    const viewer = viewerId ?? null;
    const rows = await conn<RawArticle[]>`
      SELECT a.*,
        COALESCE((SELECT array_agg(t.tag ORDER BY t.position) FROM article_tags t WHERE t.article_id = a.id), '{}') AS tag_list,
        (SELECT count(*) FROM favorites f WHERE f.article_id = a.id)::int AS favorites_count,
        EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${viewer}::uuid) AS favorited
      FROM articles a WHERE a.slug = ${slug}`;
    return rows[0] ? toRecord(rows[0]) : undefined;
  }

  async byIds(ids: string[], viewerId?: string): Promise<ArticleRecord[]> {
    if (ids.length === 0) return [];
    const conn = await this.conn('read');
    const viewer = viewerId ?? null;
    const rows = await conn<RawArticle[]>`
      SELECT a.*,
        COALESCE((SELECT array_agg(t.tag ORDER BY t.position) FROM article_tags t WHERE t.article_id = a.id), '{}') AS tag_list,
        (SELECT count(*) FROM favorites f WHERE f.article_id = a.id)::int AS favorites_count,
        EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${viewer}::uuid) AS favorited
      FROM articles a WHERE a.id IN ${conn(ids)}`;
    return rows.map(toRecord);
  }

  async search(query: ArticleQuery, viewerId?: string): Promise<{ records: ArticleRecord[]; total: number }> {
    if (query.authorIds && query.authorIds.length === 0) return { records: [], total: 0 };
    const conn = await this.conn('read');
    const viewer = viewerId ?? null;
    const tag = query.tag ?? null;
    const authorId = query.authorId ?? null;
    const favoritedBy = query.favoritedBy ?? null;
    const authors = query.authorIds ? conn`AND a.author_id IN ${conn(query.authorIds)}` : conn``;
    const rows = await conn<RawArticle[]>`
      SELECT a.*, count(*) OVER ()::int AS total,
        COALESCE((SELECT array_agg(t.tag ORDER BY t.position) FROM article_tags t WHERE t.article_id = a.id), '{}') AS tag_list,
        (SELECT count(*) FROM favorites f WHERE f.article_id = a.id)::int AS favorites_count,
        EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${viewer}::uuid) AS favorited
      FROM articles a
      WHERE (${tag}::text IS NULL OR EXISTS (SELECT 1 FROM article_tags t WHERE t.article_id = a.id AND t.tag = ${tag}::text))
        AND (${authorId}::uuid IS NULL OR a.author_id = ${authorId}::uuid)
        AND (${favoritedBy}::uuid IS NULL OR EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${favoritedBy}::uuid))
        ${authors}
      ORDER BY a.created_at DESC, a.id
      LIMIT ${query.limit} OFFSET ${query.offset}`;
    if (rows.length === 0 && query.offset > 0) {
      const [count] = await conn<{ total: number }[]>`
        SELECT count(*)::int AS total FROM articles a
        WHERE (${tag}::text IS NULL OR EXISTS (SELECT 1 FROM article_tags t WHERE t.article_id = a.id AND t.tag = ${tag}::text))
          AND (${authorId}::uuid IS NULL OR a.author_id = ${authorId}::uuid)
          AND (${favoritedBy}::uuid IS NULL OR EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${favoritedBy}::uuid))
          ${authors}`;
      return { records: [], total: count?.total ?? 0 };
    }
    return { records: rows.map(toRecord), total: rows[0]?.total ?? 0 };
  }

  async setTags(articleId: string, tags: string[]): Promise<void> {
    await this.sql`DELETE FROM article_tags WHERE article_id = ${articleId}`;
    for (const [position, tag] of tags.entries()) {
      await this.sql`INSERT INTO article_tags (article_id, tag, position) VALUES (${articleId}, ${tag}, ${position})`;
    }
  }

  async slugExists(slug: string): Promise<boolean> {
    return (await this.findOne({ slug })) !== undefined;
  }

  async touch(id: string, fields: { slug: string; title: string; description: string; body: string }): Promise<void> {
    await this
      .sql`UPDATE articles SET slug = ${fields.slug}, title = ${fields.title}, description = ${fields.description},
      body = ${fields.body}, updated_at = clock_timestamp() WHERE id = ${id}`;
  }

  async remove(id: string): Promise<void> {
    await this.sql`DELETE FROM articles WHERE id = ${id}`;
  }

  async favorite(userId: string, articleId: string): Promise<void> {
    await this.sql`INSERT INTO favorites (user_id, article_id) VALUES (${userId}, ${articleId}) ON CONFLICT DO NOTHING`;
  }

  async unfavorite(userId: string, articleId: string): Promise<void> {
    await this.sql`DELETE FROM favorites WHERE user_id = ${userId} AND article_id = ${articleId}`;
  }

  async allTags(): Promise<string[]> {
    const conn = await this.conn('read');
    const rows = await conn<{ tag: string }[]>`
      SELECT tag FROM article_tags GROUP BY tag ORDER BY count(*) DESC, tag`;
    return rows.map((row) => row.tag);
  }
}
