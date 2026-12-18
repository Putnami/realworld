import { Repository } from '@putnami/database';
import type { Article, Comment, Profile } from '../lib/types';
import { ArticlesTable, CommentsTable, type UserRow, UsersTable } from '../db/schema';

const iso = (value: unknown): string =>
  value instanceof Date ? value.toISOString() : new Date(String(value)).toISOString();

interface AuthorColumns {
  authorUsername: string;
  authorBio: string | null;
  authorImage: string | null;
  following: boolean;
}

const author = (row: AuthorColumns): Profile => ({
  username: row.authorUsername,
  bio: row.authorBio ?? null,
  image: row.authorImage ?? null,
  following: Boolean(row.following),
});

export class UserRepository extends Repository<typeof UsersTable> {
  constructor() {
    super(UsersTable);
  }

  async profile(username: string, viewerId: number | null): Promise<(Profile & { id: number }) | undefined> {
    const [row] = await this.sql<
      { id: number; username: string; bio: string | null; image: string | null; following: boolean }[]
    >`
      SELECT u.id, u.username, u.bio, u.image,
        EXISTS (SELECT 1 FROM follows f WHERE f.followee_id = u.id AND f.follower_id = ${viewerId}::int) AS following
      FROM users u WHERE u.username = ${username}`;
    if (!row) return undefined;
    return {
      id: row.id,
      username: row.username,
      bio: row.bio ?? null,
      image: row.image ?? null,
      following: row.following,
    };
  }

  async insert(values: { username: string; email: string; passwordHash: string }): Promise<UserRow> {
    const [row] = await this.sql<UserRow[]>`
      INSERT INTO users (username, email, password_hash) VALUES (${values.username}, ${values.email}, ${values.passwordHash})
      RETURNING *`;
    if (!row) throw new Error('user insert returned no row');
    return row;
  }

  async follow(followerId: number, followeeId: number) {
    await this
      .sql`INSERT INTO follows (follower_id, followee_id) VALUES (${followerId}, ${followeeId}) ON CONFLICT DO NOTHING`;
  }

  async unfollow(followerId: number, followeeId: number) {
    await this.sql`DELETE FROM follows WHERE follower_id = ${followerId} AND followee_id = ${followeeId}`;
  }
}

export interface ArticleFilters {
  tag?: string;
  author?: string;
  favorited?: string;
  feedOf?: number;
  limit: number;
  offset: number;
}

interface ArticleQueryRow extends AuthorColumns {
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
}

export class ArticleRepository extends Repository<typeof ArticlesTable> {
  constructor() {
    super(ArticlesTable);
  }

  private toArticle(row: ArticleQueryRow, withBody: boolean): Article {
    const article: Article = {
      slug: row.slug,
      title: row.title,
      description: row.description,
      tagList: row.tagList ?? [],
      createdAt: iso(row.createdAt),
      updatedAt: iso(row.updatedAt),
      favorited: Boolean(row.favorited),
      favoritesCount: Number(row.favoritesCount),
      author: author(row),
    };
    if (withBody) article.body = row.body;
    return article;
  }

  async list(
    filters: ArticleFilters,
    viewerId: number | null,
  ): Promise<{ articles: Article[]; articlesCount: number }> {
    const tag = filters.tag ?? null;
    const authorName = filters.author ?? null;
    const favorited = filters.favorited ?? null;
    const feedOf = filters.feedOf ?? null;
    const where = this.sql`
      (${tag}::text IS NULL OR ${tag}::text = ANY (a.tag_list))
      AND (${authorName}::text IS NULL OR u.username = ${authorName}::text)
      AND (${favorited}::text IS NULL OR EXISTS (
        SELECT 1 FROM favorites fv JOIN users fu ON fu.id = fv.user_id
        WHERE fv.article_id = a.id AND fu.username = ${favorited}::text))
      AND (${feedOf}::int IS NULL OR EXISTS (
        SELECT 1 FROM follows fo WHERE fo.followee_id = a.author_id AND fo.follower_id = ${feedOf}::int))`;
    const rows = await this.sql<ArticleQueryRow[]>`
      SELECT a.id, a.slug, a.title, a.description, a.body, a.tag_list, a.created_at, a.updated_at,
        (SELECT count(*)::int FROM favorites f WHERE f.article_id = a.id) AS favorites_count,
        EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${viewerId}::int) AS favorited,
        u.username AS author_username, u.bio AS author_bio, u.image AS author_image,
        EXISTS (SELECT 1 FROM follows fo WHERE fo.followee_id = u.id AND fo.follower_id = ${viewerId}::int) AS following
      FROM articles a JOIN users u ON u.id = a.author_id
      WHERE ${where}
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT ${filters.limit} OFFSET ${filters.offset}`;
    const [count] = await this.sql<{ count: number }[]>`
      SELECT count(*)::int AS count FROM articles a JOIN users u ON u.id = a.author_id WHERE ${where}`;
    return { articles: rows.map((row) => this.toArticle(row, false)), articlesCount: count?.count ?? 0 };
  }

  async bySlug(
    slug: string,
    viewerId: number | null,
  ): Promise<(Article & { id: number; authorId: number }) | undefined> {
    const [row] = await this.sql<(ArticleQueryRow & { authorId: number })[]>`
      SELECT a.id, a.author_id, a.slug, a.title, a.description, a.body, a.tag_list, a.created_at, a.updated_at,
        (SELECT count(*)::int FROM favorites f WHERE f.article_id = a.id) AS favorites_count,
        EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${viewerId}::int) AS favorited,
        u.username AS author_username, u.bio AS author_bio, u.image AS author_image,
        EXISTS (SELECT 1 FROM follows fo WHERE fo.followee_id = u.id AND fo.follower_id = ${viewerId}::int) AS following
      FROM articles a JOIN users u ON u.id = a.author_id
      WHERE a.slug = ${slug}`;
    if (!row) return undefined;
    return { ...this.toArticle(row, true), id: row.id, authorId: row.authorId };
  }

  async slugTaken(slug: string): Promise<boolean> {
    const [row] = await this.sql<
      { taken: boolean }[]
    >`SELECT EXISTS (SELECT 1 FROM articles WHERE slug = ${slug}) AS taken`;
    return Boolean(row?.taken);
  }

  async insert(values: {
    slug: string;
    title: string;
    description: string;
    body: string;
    tagList: string[];
    authorId: number;
  }): Promise<void> {
    await this.sql`
      INSERT INTO articles (slug, title, description, body, tag_list, author_id)
      VALUES (${values.slug}, ${values.title}, ${values.description}, ${values.body},
        ${this.sql.array(values.tagList, 'TEXT')}, ${values.authorId})`;
  }

  async update(
    id: number,
    values: { title: string; description: string; body: string; tagList: string[] },
  ): Promise<void> {
    await this.sql`
      UPDATE articles SET title = ${values.title}, description = ${values.description}, body = ${values.body},
        tag_list = ${this.sql.array(values.tagList, 'TEXT')}, updated_at = clock_timestamp()
      WHERE id = ${id}`;
  }

  async remove(id: number) {
    await this.sql`DELETE FROM articles WHERE id = ${id}`;
  }

  async favorite(userId: number, articleId: number) {
    await this.sql`INSERT INTO favorites (user_id, article_id) VALUES (${userId}, ${articleId}) ON CONFLICT DO NOTHING`;
  }

  async unfavorite(userId: number, articleId: number) {
    await this.sql`DELETE FROM favorites WHERE user_id = ${userId} AND article_id = ${articleId}`;
  }

  async tags(): Promise<string[]> {
    const rows = await this.sql<{ tag: string }[]>`
      SELECT tag FROM (SELECT unnest(tag_list) AS tag FROM articles) t
      GROUP BY tag ORDER BY count(*) DESC, tag LIMIT 50`;
    return rows.map((row) => row.tag);
  }
}

interface CommentQueryRow extends AuthorColumns {
  id: number;
  body: string;
  authorId: number;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export class CommentRepository extends Repository<typeof CommentsTable> {
  constructor() {
    super(CommentsTable);
  }

  private toComment(row: CommentQueryRow): Comment {
    return {
      id: row.id,
      createdAt: iso(row.createdAt),
      updatedAt: iso(row.updatedAt),
      body: row.body,
      author: author(row),
    };
  }

  async forArticle(articleId: number, viewerId: number | null): Promise<Comment[]> {
    const rows = await this.sql<CommentQueryRow[]>`
      SELECT c.id, c.body, c.author_id, c.created_at, c.updated_at,
        u.username AS author_username, u.bio AS author_bio, u.image AS author_image,
        EXISTS (SELECT 1 FROM follows fo WHERE fo.followee_id = u.id AND fo.follower_id = ${viewerId}::int) AS following
      FROM comments c JOIN users u ON u.id = c.author_id
      WHERE c.article_id = ${articleId}
      ORDER BY c.created_at DESC, c.id DESC`;
    return rows.map((row) => this.toComment(row));
  }

  async insert(articleId: number, authorId: number, body: string): Promise<Comment> {
    const [row] = await this.sql<CommentQueryRow[]>`
      WITH c AS (
        INSERT INTO comments (body, article_id, author_id) VALUES (${body}, ${articleId}, ${authorId})
        RETURNING id, body, author_id, created_at, updated_at
      )
      SELECT c.*, u.username AS author_username, u.bio AS author_bio, u.image AS author_image, false AS following
      FROM c JOIN users u ON u.id = c.author_id`;
    if (!row) throw new Error('comment insert returned no row');
    return this.toComment(row);
  }
}
