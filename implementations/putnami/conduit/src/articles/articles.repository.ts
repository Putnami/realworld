import { Repository } from '@putnami/database';
import type { Article } from '../lib/types';
import { ArticlesTable } from './articles.table';

export interface ArticleFilter {
  tag?: string;
  author?: string;
  favorited?: string;
  /** Only the articles of the authors this user follows. */
  feedOf?: string;
  limit: number;
  offset: number;
}

interface ArticleQueryRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  body: string;
  createdAt: Date | string;
  updatedAt: Date | string;
  tagList: string[] | null;
  favorited: boolean;
  favoritesCount: number;
  authorUsername: string;
  authorBio: string | null;
  authorImage: string | null;
  authorFollowing: boolean;
}

const iso = (value: Date | string) => (value instanceof Date ? value.toISOString() : new Date(value).toISOString());

/** Reads and writes articles, their tags and their favorites. */
export class ArticleRepository extends Repository<typeof ArticlesTable> {
  constructor() {
    super(ArticlesTable);
  }

  private toArticle(row: ArticleQueryRow, withBody: boolean): Article & { id: string } {
    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      ...(withBody ? { body: row.body } : {}),
      tagList: row.tagList ?? [],
      createdAt: iso(row.createdAt),
      updatedAt: iso(row.updatedAt),
      favorited: row.favorited,
      favoritesCount: row.favoritesCount,
      author: {
        username: row.authorUsername,
        bio: row.authorBio,
        image: row.authorImage,
        following: row.authorFollowing,
      },
    };
  }

  /** One page of articles, newest first, with the total count of the filter. */
  async list(
    filter: ArticleFilter,
    viewerId: string | undefined,
  ): Promise<{ articles: Article[]; articlesCount: number }> {
    const tag = filter.tag ?? null;
    const author = filter.author ?? null;
    const favorited = filter.favorited ?? null;
    const feedOf = filter.feedOf ?? null;
    const viewer = viewerId ?? null;
    const rows = await this.sql<(ArticleQueryRow & { total: number })[]>`
      SELECT a.id, a.slug, a.title, a.description, a.body, a.created_at, a.updated_at,
        ARRAY(SELECT t.tag FROM article_tags t WHERE t.article_id = a.id ORDER BY t.position) AS tag_list,
        EXISTS(SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${viewer}::uuid) AS favorited,
        (SELECT COUNT(*)::int FROM favorites f WHERE f.article_id = a.id) AS favorites_count,
        u.username AS author_username, u.bio AS author_bio, u.image AS author_image,
        EXISTS(SELECT 1 FROM follows fo WHERE fo.followee_id = u.id AND fo.follower_id = ${viewer}::uuid) AS author_following,
        COUNT(*) OVER()::int AS total
      FROM articles a
      JOIN users u ON u.id = a.author_id
      WHERE (${tag}::text IS NULL OR EXISTS(SELECT 1 FROM article_tags t WHERE t.article_id = a.id AND t.tag = ${tag}::text))
        AND (${author}::text IS NULL OR u.username = ${author}::text)
        AND (${favorited}::text IS NULL OR EXISTS(
          SELECT 1 FROM favorites f JOIN users fu ON fu.id = f.user_id
          WHERE f.article_id = a.id AND fu.username = ${favorited}::text))
        AND (${feedOf}::uuid IS NULL OR EXISTS(
          SELECT 1 FROM follows fo WHERE fo.followee_id = a.author_id AND fo.follower_id = ${feedOf}::uuid))
      ORDER BY a.created_at DESC, a.id
      LIMIT ${filter.limit} OFFSET ${filter.offset}`;
    let articlesCount = rows[0]?.total ?? 0;
    if (rows.length === 0 && filter.offset > 0) {
      const counted = await this.list({ ...filter, offset: 0, limit: 1 }, viewerId);
      articlesCount = counted.articlesCount;
    }
    return {
      articles: rows.map((row) => {
        const { id: _id, ...article } = this.toArticle(row, false);
        return article;
      }),
      articlesCount,
    };
  }

  /** One article with its body, as the viewer sees it. */
  async bySlug(
    slug: string,
    viewerId: string | undefined,
  ): Promise<(Article & { id: string; authorId: string }) | undefined> {
    const viewer = viewerId ?? null;
    const rows = await this.sql<(ArticleQueryRow & { authorId: string })[]>`
      SELECT a.id, a.slug, a.title, a.description, a.body, a.created_at, a.updated_at, a.author_id,
        ARRAY(SELECT t.tag FROM article_tags t WHERE t.article_id = a.id ORDER BY t.position) AS tag_list,
        EXISTS(SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${viewer}::uuid) AS favorited,
        (SELECT COUNT(*)::int FROM favorites f WHERE f.article_id = a.id) AS favorites_count,
        u.username AS author_username, u.bio AS author_bio, u.image AS author_image,
        EXISTS(SELECT 1 FROM follows fo WHERE fo.followee_id = u.id AND fo.follower_id = ${viewer}::uuid) AS author_following
      FROM articles a JOIN users u ON u.id = a.author_id
      WHERE a.slug = ${slug}`;
    const row = rows[0];
    return row ? { ...this.toArticle(row, true), authorId: row.authorId } : undefined;
  }

  async replaceTags(articleId: string, tags: string[]): Promise<void> {
    await this.sql`DELETE FROM article_tags WHERE article_id = ${articleId}`;
    for (const [position, tag] of tags.entries()) {
      await this.sql`INSERT INTO article_tags (article_id, tag, position) VALUES (${articleId}, ${tag}, ${position})`;
    }
  }

  async touch(articleId: string): Promise<void> {
    await this.sql`UPDATE articles SET updated_at = clock_timestamp() WHERE id = ${articleId}`;
  }

  async favorite(userId: string, articleId: string, favorite: boolean): Promise<void> {
    if (favorite) {
      await this
        .sql`INSERT INTO favorites (user_id, article_id) VALUES (${userId}, ${articleId}) ON CONFLICT DO NOTHING`;
    } else {
      await this.sql`DELETE FROM favorites WHERE user_id = ${userId} AND article_id = ${articleId}`;
    }
  }

  async tags(): Promise<string[]> {
    const rows = await this.sql<{ tag: string }[]>`
      SELECT tag FROM article_tags GROUP BY tag ORDER BY COUNT(*) DESC, tag LIMIT 20`;
    return rows.map((row) => row.tag);
  }
}
