import type { SqlClient } from '@putnami/database';
import { db } from './db';
import { ApiError, forbidden, notFound, Validation } from './errors';
import type { Profile } from './users';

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
  author: Profile;
}

export type ArticlePreview = Omit<Article, 'body'>;

export interface Comment {
  id: number;
  createdAt: string;
  updatedAt: string;
  body: string;
  author: Profile;
}

export interface ListFilters {
  tag?: string;
  author?: string;
  favorited?: string;
  feed?: boolean;
  limit?: number;
  offset?: number;
}

interface ArticleRow {
  id: number;
  authorId: number;
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: string[] | null;
  createdAt: Date;
  updatedAt: Date;
  favorited: boolean;
  favoritesCount: number;
  authorUsername: string;
  authorBio: string | null;
  authorImage: string | null;
  authorFollowing: boolean;
}

const iso = (value: Date | string) => (value instanceof Date ? value : new Date(value)).toISOString();

const toArticle = (row: ArticleRow): Article => ({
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
    following: row.authorFollowing,
  },
});

export const toPreview = ({ body: _body, ...preview }: Article): ArticlePreview => preview;

/** The columns of an article as one viewer sees it; `a` is the article and `u` its author. */
const articleColumns = (sql: SqlClient, viewerId: number) => sql`
  a.id, a.author_id, a.slug, a.title, a.description, a.body, a.created_at, a.updated_at,
  (SELECT array_agg(t.tag ORDER BY t.position) FROM article_tags t WHERE t.article_id = a.id) AS tag_list,
  (SELECT count(*)::int FROM favorites f WHERE f.article_id = a.id) AS favorites_count,
  EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = ${viewerId}) AS favorited,
  u.username AS author_username, u.bio AS author_bio, u.image AS author_image,
  EXISTS (SELECT 1 FROM follows fo WHERE fo.followee_id = u.id AND fo.follower_id = ${viewerId}) AS author_following`;

async function findRow(slug: string, viewerId = 0): Promise<ArticleRow> {
  const sql = await db();
  const [row] = await sql<ArticleRow[]>`
    SELECT ${articleColumns(sql, viewerId)} FROM articles a JOIN users u ON u.id = a.author_id WHERE a.slug = ${slug}`;
  if (!row) throw notFound('article');
  return row;
}

export const getArticle = async (slug: string, viewerId?: number) => toArticle(await findRow(slug, viewerId));

const clamp = (value: number | undefined, fallback: number, max: number) =>
  value === undefined || !Number.isFinite(value) || value < 0 ? fallback : Math.min(Math.floor(value), max);

export async function listArticles(
  filters: ListFilters,
  viewerId = 0,
): Promise<{ articles: ArticlePreview[]; articlesCount: number }> {
  const sql = await db();
  const limit = clamp(filters.limit, 20, 100);
  const offset = clamp(filters.offset, 0, Number.MAX_SAFE_INTEGER);
  const conditions = [sql`TRUE`];
  if (filters.tag) {
    conditions.push(sql`EXISTS (SELECT 1 FROM article_tags t WHERE t.article_id = a.id AND t.tag = ${filters.tag})`);
  }
  if (filters.author) conditions.push(sql`u.username = ${filters.author}`);
  if (filters.favorited) {
    conditions.push(sql`EXISTS (SELECT 1 FROM favorites f JOIN users fu ON fu.id = f.user_id
      WHERE f.article_id = a.id AND fu.username = ${filters.favorited})`);
  }
  if (filters.feed) {
    conditions.push(
      sql`EXISTS (SELECT 1 FROM follows fo WHERE fo.followee_id = a.author_id AND fo.follower_id = ${viewerId})`,
    );
  }
  let where = conditions[0]!;
  for (const condition of conditions.slice(1)) where = sql`${where} AND ${condition}`;

  const [counted] = await sql<{ count: number }[]>`
    SELECT count(*)::int AS count FROM articles a JOIN users u ON u.id = a.author_id WHERE ${where}`;
  const rows = await sql<ArticleRow[]>`
    SELECT ${articleColumns(sql, viewerId)} FROM articles a JOIN users u ON u.id = a.author_id
    WHERE ${where} ORDER BY a.created_at DESC, a.id DESC LIMIT ${limit} OFFSET ${offset}`;
  return { articles: rows.map((row) => toPreview(toArticle(row))), articlesCount: counted?.count ?? 0 };
}

const slugify = (title: string) =>
  title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'article';

const uniqueSlug = (title: string) => `${slugify(title)}-${crypto.randomUUID().slice(0, 8)}`;

function readTags(value: unknown, errors: Validation): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== 'string')) {
    errors.add('tagList', 'must be a list of strings');
    return undefined;
  }
  const tags: string[] = [];
  for (const tag of value as string[]) {
    const clean = tag.trim();
    if (clean && !tags.includes(clean)) tags.push(clean);
  }
  return tags;
}

async function writeTags(sql: SqlClient, articleId: number, tags: string[]) {
  await sql`DELETE FROM article_tags WHERE article_id = ${articleId}`;
  for (const [position, tag] of tags.entries()) {
    await sql`INSERT INTO article_tags (article_id, tag, position) VALUES (${articleId}, ${tag}, ${position})`;
  }
}

const text = (input: Record<string, unknown>, name: string) => {
  const value = input[name];
  return typeof value === 'string' ? value : value === undefined || value === null ? value : String(value);
};

export async function createArticle(authorId: number, input: Record<string, unknown>): Promise<Article> {
  const errors = new Validation();
  const fields = { title: text(input, 'title'), description: text(input, 'description'), body: text(input, 'body') };
  for (const [name, value] of Object.entries(fields)) {
    if (value === undefined || value === null || value.trim() === '') errors.add(name, "can't be blank");
  }
  const tags = readTags(input['tagList'], errors);
  errors.throwIfAny();

  const sql = await db();
  const [created] = await sql<{ id: number; slug: string }[]>`
    INSERT INTO articles (slug, title, description, body, author_id)
    VALUES (${uniqueSlug(fields.title!)}, ${fields.title!.trim()}, ${fields.description!}, ${fields.body!}, ${authorId})
    RETURNING id, slug`;
  await writeTags(sql, created!.id, tags ?? []);
  return getArticle(created!.slug, authorId);
}

export async function updateArticle(viewerId: number, slug: string, input: Record<string, unknown>): Promise<Article> {
  const row = await findRow(slug, viewerId);
  if (row.authorId !== viewerId) throw forbidden('article');
  const errors = new Validation();
  const next: Record<string, string> = {};
  for (const name of ['title', 'description', 'body'] as const) {
    if (!(name in input)) continue;
    const value = text(input, name);
    if (value === undefined || value === null || value.trim() === '') errors.add(name, "can't be blank");
    else next[name] = value;
  }
  if ('tagList' in input && input['tagList'] === null) errors.add('tagList', "can't be null");
  const tags = input['tagList'] === null ? undefined : readTags(input['tagList'], errors);
  errors.throwIfAny();

  const sql = await db();
  await sql`
    UPDATE articles SET
      title = ${next['title']?.trim() ?? row.title},
      description = ${next['description'] ?? row.description},
      body = ${next['body'] ?? row.body},
      updated_at = clock_timestamp()
    WHERE id = ${row.id}`;
  if (tags) await writeTags(sql, row.id, tags);
  return getArticle(slug, viewerId);
}

export async function deleteArticle(viewerId: number, slug: string): Promise<void> {
  const row = await findRow(slug, viewerId);
  if (row.authorId !== viewerId) throw forbidden('article');
  const sql = await db();
  await sql`DELETE FROM articles WHERE id = ${row.id}`;
}

export async function setFavorite(viewerId: number, slug: string, favorite: boolean): Promise<Article> {
  const row = await findRow(slug, viewerId);
  const sql = await db();
  if (favorite) {
    await sql`INSERT INTO favorites (user_id, article_id) VALUES (${viewerId}, ${row.id}) ON CONFLICT DO NOTHING`;
  } else {
    await sql`DELETE FROM favorites WHERE user_id = ${viewerId} AND article_id = ${row.id}`;
  }
  return getArticle(slug, viewerId);
}

interface CommentRow {
  id: number;
  authorId: number;
  body: string;
  createdAt: Date;
  updatedAt: Date;
  authorUsername: string;
  authorBio: string | null;
  authorImage: string | null;
  authorFollowing: boolean;
}

const toComment = (row: CommentRow): Comment => ({
  id: row.id,
  createdAt: iso(row.createdAt),
  updatedAt: iso(row.updatedAt),
  body: row.body,
  author: { username: row.authorUsername, bio: row.authorBio, image: row.authorImage, following: row.authorFollowing },
});

const commentColumns = (sql: SqlClient, viewerId: number) => sql`
  c.id, c.author_id, c.body, c.created_at, c.updated_at,
  u.username AS author_username, u.bio AS author_bio, u.image AS author_image,
  EXISTS (SELECT 1 FROM follows fo WHERE fo.followee_id = u.id AND fo.follower_id = ${viewerId}) AS author_following`;

export async function listComments(slug: string, viewerId = 0): Promise<Comment[]> {
  const article = await findRow(slug, viewerId);
  const sql = await db();
  const rows = await sql<CommentRow[]>`
    SELECT ${commentColumns(sql, viewerId)} FROM comments c JOIN users u ON u.id = c.author_id
    WHERE c.article_id = ${article.id} ORDER BY c.created_at ASC, c.id ASC`;
  return rows.map(toComment);
}

export async function addComment(viewerId: number, slug: string, input: Record<string, unknown>): Promise<Comment> {
  const article = await findRow(slug, viewerId);
  const body = text(input, 'body');
  if (body === undefined || body === null || body.trim() === '') throw ApiError.of(422, 'body', "can't be blank");
  const sql = await db();
  const [created] = await sql<{ id: number }[]>`
    INSERT INTO comments (article_id, author_id, body) VALUES (${article.id}, ${viewerId}, ${body}) RETURNING id`;
  const [row] = await sql<CommentRow[]>`
    SELECT ${commentColumns(sql, viewerId)} FROM comments c JOIN users u ON u.id = c.author_id WHERE c.id = ${created!.id}`;
  return toComment(row!);
}

export async function deleteComment(viewerId: number, slug: string, commentId: string): Promise<void> {
  const article = await findRow(slug, viewerId);
  const id = Number(commentId);
  const sql = await db();
  const [comment] = Number.isInteger(id)
    ? await sql<{ authorId: number }[]>`SELECT author_id FROM comments WHERE id = ${id} AND article_id = ${article.id}`
    : [];
  if (!comment) throw notFound('comment');
  if (comment.authorId !== viewerId) throw forbidden('comment');
  await sql`DELETE FROM comments WHERE id = ${id}`;
}

export async function listTags(): Promise<string[]> {
  const sql = await db();
  const rows = await sql<{ tag: string }[]>`
    SELECT tag FROM article_tags GROUP BY tag ORDER BY count(*) DESC, tag ASC`;
  return rows.map((row) => row.tag);
}
