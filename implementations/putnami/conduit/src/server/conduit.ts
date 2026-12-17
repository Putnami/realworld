import { database } from '@putnami/database';
import type { ArticleDto, CommentDto, FieldErrors, ProfileDto, UserDto } from '../lib/types';
import { forbidden, invalid, notFound, ApiError } from './errors';
import { issueToken } from './jwt';

// biome-ignore lint/suspicious/noExplicitAny: rows of raw SQL
type Row = any;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

async function db() {
  return database();
}

function iso(value: unknown): string {
  return new Date(value as string).toISOString();
}

/** An empty or whitespace-only string is no value: bio and image normalize it to null. */
function nullable(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function isBlank(value: unknown): boolean {
  return typeof value !== 'string' || value.trim() === '';
}

// ---------------------------------------------------------------- users

interface UserRow {
  id: number;
  username: string;
  email: string;
  passwordHash: string;
  bio: string | null;
  image: string | null;
}

const USER_COLUMNS = `id, username, email, password_hash AS "passwordHash", bio, image`;

function toUserDto(user: UserRow): UserDto {
  return {
    email: user.email,
    token: issueToken(user.id, user.username),
    username: user.username,
    bio: user.bio,
    image: user.image,
  };
}

async function userById(id: number): Promise<UserRow | undefined> {
  const sql = await db();
  const [row] = await sql.unsafe(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
  return row as UserRow | undefined;
}

async function userByUsername(username: string): Promise<UserRow | undefined> {
  const sql = await db();
  const [row] = await sql.unsafe(`SELECT ${USER_COLUMNS} FROM users WHERE username = $1`, [username]);
  return row as UserRow | undefined;
}

async function takenErrors(username: string | undefined, email: string | undefined, exceptId = 0) {
  const sql = await db();
  const errors: FieldErrors = {};
  if (username !== undefined) {
    const [row] = await sql.unsafe('SELECT 1 FROM users WHERE username = $1 AND id <> $2', [username, exceptId]);
    if (row) errors.username = ['has already been taken'];
  }
  if (email !== undefined) {
    const [row] = await sql.unsafe('SELECT 1 FROM users WHERE lower(email) = lower($1) AND id <> $2', [
      email,
      exceptId,
    ]);
    if (row) errors.email = ['has already been taken'];
  }
  return errors;
}

export interface RegisterInput {
  username?: unknown;
  email?: unknown;
  password?: unknown;
}

export async function register(input: RegisterInput): Promise<UserDto> {
  const errors: FieldErrors = {};
  if (isBlank(input.username)) errors.username = ["can't be blank"];
  if (isBlank(input.email)) errors.email = ["can't be blank"];
  else if (!EMAIL.test(String(input.email).trim())) errors.email = ['is invalid'];
  if (isBlank(input.password)) errors.password = ["can't be blank"];
  else if (String(input.password).length < MIN_PASSWORD)
    errors.password = [`is too short (minimum is ${MIN_PASSWORD} characters)`];
  if (Object.keys(errors).length) throw invalid(errors);

  const username = String(input.username).trim();
  const email = String(input.email).trim();
  const taken = await takenErrors(username, email);
  if (Object.keys(taken).length) throw new ApiError(409, taken);

  const hash = await Bun.password.hash(String(input.password), { algorithm: 'bcrypt', cost: 10 });
  const sql = await db();
  const [row] = await sql.unsafe(
    `INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING ${USER_COLUMNS}`,
    [username, email, hash],
  );
  return toUserDto(row as UserRow);
}

export async function login(input: { email?: unknown; password?: unknown }): Promise<UserDto> {
  const errors: FieldErrors = {};
  if (isBlank(input.email)) errors.email = ["can't be blank"];
  else if (!EMAIL.test(String(input.email).trim())) errors.email = ['is invalid'];
  if (isBlank(input.password)) errors.password = ["can't be blank"];
  if (Object.keys(errors).length) throw invalid(errors);

  const sql = await db();
  const [row] = await sql.unsafe(`SELECT ${USER_COLUMNS} FROM users WHERE lower(email) = lower($1)`, [
    String(input.email).trim(),
  ]);
  const user = row as UserRow | undefined;
  if (!user || !(await Bun.password.verify(String(input.password), user.passwordHash))) {
    throw new ApiError(401, { credentials: ['invalid'] });
  }
  return toUserDto(user);
}

export async function currentUser(userId: number): Promise<UserDto | undefined> {
  const user = await userById(userId);
  return user ? toUserDto(user) : undefined;
}

export interface UpdateUserInput {
  email?: unknown;
  username?: unknown;
  password?: unknown;
  bio?: unknown;
  image?: unknown;
}

export async function updateUser(userId: number, input: UpdateUserInput): Promise<UserDto> {
  const user = await userById(userId);
  if (!user) throw new ApiError(401, { token: ['is invalid'] });

  const errors: FieldErrors = {};
  if ('username' in input && isBlank(input.username)) errors.username = ["can't be blank"];
  if ('email' in input) {
    if (isBlank(input.email)) errors.email = ["can't be blank"];
    else if (!EMAIL.test(String(input.email).trim())) errors.email = ['is invalid'];
  }
  if ('password' in input) {
    if (isBlank(input.password)) errors.password = ["can't be blank"];
    else if (String(input.password).length < MIN_PASSWORD) {
      errors.password = [`is too short (minimum is ${MIN_PASSWORD} characters)`];
    }
  }
  for (const field of ['bio', 'image'] as const) {
    if (field in input && input[field] !== null && typeof input[field] !== 'string') errors[field] = ['is invalid'];
  }
  if (Object.keys(errors).length) throw invalid(errors);

  const username = 'username' in input ? String(input.username).trim() : user.username;
  const email = 'email' in input ? String(input.email).trim() : user.email;
  const taken = await takenErrors(
    username !== user.username ? username : undefined,
    email.toLowerCase() !== user.email.toLowerCase() ? email : undefined,
    user.id,
  );
  if (Object.keys(taken).length) throw new ApiError(409, taken);

  const bio = 'bio' in input ? nullable(input.bio) : user.bio;
  const image = 'image' in input ? nullable(input.image) : user.image;
  const hash =
    'password' in input
      ? await Bun.password.hash(String(input.password), { algorithm: 'bcrypt', cost: 10 })
      : user.passwordHash;

  const sql = await db();
  const [row] = await sql.unsafe(
    `UPDATE users SET username = $2, email = $3, bio = $4, image = $5, password_hash = $6
     WHERE id = $1 RETURNING ${USER_COLUMNS}`,
    [user.id, username, email, bio, image, hash],
  );
  return toUserDto(row as UserRow);
}

// ---------------------------------------------------------------- profiles

async function isFollowing(viewerId: number | undefined, userId: number): Promise<boolean> {
  if (!viewerId) return false;
  const sql = await db();
  const [row] = await sql.unsafe('SELECT 1 FROM follows WHERE follower_id = $1 AND followee_id = $2', [
    viewerId,
    userId,
  ]);
  return Boolean(row);
}

export async function profile(username: string, viewerId?: number): Promise<ProfileDto> {
  const user = await userByUsername(username);
  if (!user) throw notFound('profile');
  return {
    username: user.username,
    bio: user.bio,
    image: user.image,
    following: await isFollowing(viewerId, user.id),
  };
}

export async function follow(username: string, viewerId: number, on: boolean): Promise<ProfileDto> {
  const user = await userByUsername(username);
  if (!user) throw notFound('profile');
  const sql = await db();
  if (on) {
    if (user.id !== viewerId) {
      await sql.unsafe('INSERT INTO follows (follower_id, followee_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
        viewerId,
        user.id,
      ]);
    }
  } else {
    await sql.unsafe('DELETE FROM follows WHERE follower_id = $1 AND followee_id = $2', [viewerId, user.id]);
  }
  return profile(username, viewerId);
}

// ---------------------------------------------------------------- articles

/** Selects article rows, with their author, tags, favorite count and the viewer's flags ($1 is the viewer id). */
const ARTICLE_SELECT = `
  SELECT a.id, a.slug, a.title, a.description, a.body,
         a.created_at AS "createdAt", a.updated_at AS "updatedAt",
         u.username AS "authorUsername", u.bio AS "authorBio", u.image AS "authorImage",
         a.author_id AS "authorId",
         COALESCE((SELECT array_agg(t.tag ORDER BY t.position) FROM article_tags t WHERE t.article_id = a.id),
                  '{}') AS "tagList",
         (SELECT count(*)::int FROM favorites f WHERE f.article_id = a.id) AS "favoritesCount",
         EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = $1) AS "favorited",
         EXISTS (SELECT 1 FROM follows w WHERE w.followee_id = a.author_id AND w.follower_id = $1) AS "following"
  FROM articles a JOIN users u ON u.id = a.author_id`;

function toArticleDto(row: Row, withBody: boolean): ArticleDto {
  const article: ArticleDto = {
    slug: row.slug,
    title: row.title,
    description: row.description,
    tagList: Array.isArray(row.tagList) ? row.tagList : [],
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
    favorited: Boolean(row.favorited),
    favoritesCount: Number(row.favoritesCount),
    author: {
      username: row.authorUsername,
      bio: row.authorBio,
      image: row.authorImage,
      following: Boolean(row.following),
    },
  };
  if (withBody) {
    return {
      slug: article.slug,
      title: article.title,
      description: article.description,
      body: row.body,
      tagList: article.tagList,
      createdAt: article.createdAt,
      updatedAt: article.updatedAt,
      favorited: article.favorited,
      favoritesCount: article.favoritesCount,
      author: article.author,
    };
  }
  return article;
}

async function articleRow(slug: string, viewerId?: number): Promise<Row | undefined> {
  const sql = await db();
  const [row] = await sql.unsafe(`${ARTICLE_SELECT} WHERE a.slug = $2`, [viewerId ?? 0, slug]);
  return row;
}

export async function article(slug: string, viewerId?: number): Promise<ArticleDto> {
  const row = await articleRow(slug, viewerId);
  if (!row) throw notFound('article');
  return toArticleDto(row, true);
}

export interface ArticleQuery {
  tag?: string;
  author?: string;
  favorited?: string;
  feedOf?: number;
  limit?: number;
  offset?: number;
}

export interface ArticleList {
  articles: ArticleDto[];
  articlesCount: number;
}

export async function listArticles(query: ArticleQuery, viewerId?: number): Promise<ArticleList> {
  const where: string[] = [];
  const params: unknown[] = [viewerId ?? 0];
  const param = (value: unknown) => {
    params.push(value);
    return `$${params.length}`;
  };
  if (query.tag)
    where.push(`EXISTS (SELECT 1 FROM article_tags t WHERE t.article_id = a.id AND t.tag = ${param(query.tag)})`);
  if (query.author) where.push(`u.username = ${param(query.author)}`);
  if (query.favorited) {
    where.push(`EXISTS (SELECT 1 FROM favorites f JOIN users fu ON fu.id = f.user_id
                 WHERE f.article_id = a.id AND fu.username = ${param(query.favorited)})`);
  }
  if (query.feedOf) {
    where.push(
      `EXISTS (SELECT 1 FROM follows w WHERE w.followee_id = a.author_id AND w.follower_id = ${param(query.feedOf)})`,
    );
  }
  const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
  const limit = clamp(query.limit, 20, 1, 100);
  const offset = clamp(query.offset, 0, 0, Number.MAX_SAFE_INTEGER);

  const sql = await db();
  const rows = await sql.unsafe(
    `${ARTICLE_SELECT}${clause} ORDER BY a.created_at DESC, a.id DESC LIMIT ${limit} OFFSET ${offset}`,
    params,
  );
  const [count] = await sql.unsafe(
    `SELECT count(*)::int AS n FROM articles a JOIN users u ON u.id = a.author_id${clause}`,
    params,
  );
  return { articles: rows.map((row: Row) => toArticleDto(row, false)), articlesCount: Number(count?.n ?? 0) };
}

function clamp(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const suffix = Math.random().toString(36).slice(2, 8);
  return base ? `${base}-${suffix}` : suffix;
}

function cleanTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  for (const tag of tags) {
    if (typeof tag !== 'string') continue;
    const value = tag.trim();
    if (value) seen.add(value);
  }
  return [...seen];
}

async function writeTags(articleId: number, tags: string[]) {
  const sql = await db();
  await sql.unsafe('DELETE FROM article_tags WHERE article_id = $1', [articleId]);
  for (const [position, tag] of tags.entries()) {
    await sql.unsafe('INSERT INTO article_tags (article_id, tag, position) VALUES ($1, $2, $3)', [
      articleId,
      tag,
      position,
    ]);
  }
}

export interface ArticleInput {
  title?: unknown;
  description?: unknown;
  body?: unknown;
  tagList?: unknown;
}

export async function createArticle(authorId: number, input: ArticleInput): Promise<ArticleDto> {
  const errors: FieldErrors = {};
  if (isBlank(input.title)) errors.title = ["can't be blank"];
  if (isBlank(input.description)) errors.description = ["can't be blank"];
  if (isBlank(input.body)) errors.body = ["can't be blank"];
  if ('tagList' in input && input.tagList !== undefined && !Array.isArray(input.tagList)) {
    errors.tagList = ['must be an array'];
  }
  if (Object.keys(errors).length) throw invalid(errors);

  const sql = await db();
  const title = String(input.title).trim();
  const [row] = await sql.unsafe(
    'INSERT INTO articles (slug, title, description, body, author_id) VALUES ($1, $2, $3, $4, $5) RETURNING id, slug',
    [slugify(title), title, String(input.description).trim(), String(input.body), authorId],
  );
  await writeTags(row.id, cleanTags(input.tagList));
  return article(row.slug, authorId);
}

async function ownedArticle(slug: string, userId: number): Promise<Row> {
  const sql = await db();
  const [row] = await sql.unsafe('SELECT id, author_id AS "authorId", title FROM articles WHERE slug = $1', [slug]);
  if (!row) throw notFound('article');
  if (row.authorId !== userId) throw forbidden('article');
  return row;
}

export async function updateArticle(slug: string, userId: number, input: ArticleInput): Promise<ArticleDto> {
  const current = await ownedArticle(slug, userId);
  const errors: FieldErrors = {};
  for (const field of ['title', 'description', 'body'] as const) {
    if (field in input && isBlank(input[field])) errors[field] = ["can't be blank"];
  }
  if ('tagList' in input && !Array.isArray(input.tagList)) errors.tagList = ['must be an array'];
  if (Object.keys(errors).length) throw invalid(errors);

  const sets: string[] = [];
  const params: unknown[] = [current.id];
  for (const field of ['title', 'description', 'body'] as const) {
    if (field in input) {
      params.push(field === 'body' ? String(input[field]) : String(input[field]).trim());
      sets.push(`${field} = $${params.length}`);
    }
  }
  sets.push('updated_at = clock_timestamp()');
  const sql = await db();
  await sql.unsafe(`UPDATE articles SET ${sets.join(', ')} WHERE id = $1`, params);
  if ('tagList' in input) await writeTags(current.id, cleanTags(input.tagList));
  return article(slug, userId);
}

export async function deleteArticle(slug: string, userId: number): Promise<void> {
  const current = await ownedArticle(slug, userId);
  const sql = await db();
  await sql.unsafe('DELETE FROM articles WHERE id = $1', [current.id]);
}

export async function favorite(slug: string, userId: number, on: boolean): Promise<ArticleDto> {
  const sql = await db();
  const [row] = await sql.unsafe('SELECT id FROM articles WHERE slug = $1', [slug]);
  if (!row) throw notFound('article');
  if (on) {
    await sql.unsafe('INSERT INTO favorites (user_id, article_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
      userId,
      row.id,
    ]);
  } else {
    await sql.unsafe('DELETE FROM favorites WHERE user_id = $1 AND article_id = $2', [userId, row.id]);
  }
  return article(slug, userId);
}

/** Every tag in use, the most recently used first. */
export async function tags(limit?: number): Promise<string[]> {
  const sql = await db();
  const rows = await sql.unsafe(
    `SELECT tag FROM article_tags GROUP BY tag ORDER BY max(article_id) DESC, tag ASC${limit ? ` LIMIT ${Math.trunc(limit)}` : ''}`,
  );
  return rows.map((row: Row) => row.tag as string);
}

// ---------------------------------------------------------------- bookmarks

export interface BookmarkDto {
  slug: string;
  createdAt: string;
}

/** Bookmarks an article for the user, once: a second call answers the first bookmark. */
export async function bookmark(slug: string, userId: number): Promise<BookmarkDto> {
  const id = await articleId(slug);
  const sql = await db();
  await sql.unsafe('INSERT INTO bookmarks (user_id, article_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, id]);
  const [row] = await sql.unsafe(
    'SELECT created_at AS "createdAt" FROM bookmarks WHERE user_id = $1 AND article_id = $2',
    [userId, id],
  );
  return { slug, createdAt: iso(row.createdAt) };
}

/** Removes the user's bookmark of an article, if any. */
export async function unbookmark(slug: string, userId: number): Promise<void> {
  const id = await articleId(slug);
  const sql = await db();
  await sql.unsafe('DELETE FROM bookmarks WHERE user_id = $1 AND article_id = $2', [userId, id]);
}

export async function isBookmarked(slug: string, userId: number | undefined): Promise<boolean> {
  if (!userId) return false;
  const sql = await db();
  const [row] = await sql.unsafe(
    'SELECT 1 FROM bookmarks b JOIN articles a ON a.id = b.article_id WHERE a.slug = $1 AND b.user_id = $2',
    [slug, userId],
  );
  return Boolean(row);
}

/** The user's bookmarked articles, newest bookmark first, in the list item shape. */
export async function bookmarks(userId: number, page: { limit?: number; offset?: number }): Promise<ArticleList> {
  const limit = clamp(page.limit, 20, 1, 100);
  const offset = clamp(page.offset, 0, 0, Number.MAX_SAFE_INTEGER);
  const sql = await db();
  const rows = await sql.unsafe(
    `${ARTICLE_SELECT} JOIN bookmarks b ON b.article_id = a.id AND b.user_id = $1
     ORDER BY b.created_at DESC, a.id DESC LIMIT ${limit} OFFSET ${offset}`,
    [userId],
  );
  const [count] = await sql.unsafe('SELECT count(*)::int AS n FROM bookmarks WHERE user_id = $1', [userId]);
  return { articles: rows.map((row: Row) => toArticleDto(row, false)), articlesCount: Number(count?.n ?? 0) };
}

// ---------------------------------------------------------------- comments

const COMMENT_SELECT = `
  SELECT c.id, c.body, c.created_at AS "createdAt", c.updated_at AS "updatedAt", c.author_id AS "authorId",
         u.username AS "authorUsername", u.bio AS "authorBio", u.image AS "authorImage",
         EXISTS (SELECT 1 FROM follows w WHERE w.followee_id = c.author_id AND w.follower_id = $1) AS "following"
  FROM comments c JOIN users u ON u.id = c.author_id`;

function toCommentDto(row: Row): CommentDto {
  return {
    id: Number(row.id),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
    body: row.body,
    author: {
      username: row.authorUsername,
      bio: row.authorBio,
      image: row.authorImage,
      following: Boolean(row.following),
    },
  };
}

async function articleId(slug: string): Promise<number> {
  const sql = await db();
  const [row] = await sql.unsafe('SELECT id FROM articles WHERE slug = $1', [slug]);
  if (!row) throw notFound('article');
  return row.id;
}

export async function comments(slug: string, viewerId?: number): Promise<CommentDto[]> {
  const id = await articleId(slug);
  const sql = await db();
  const rows = await sql.unsafe(`${COMMENT_SELECT} WHERE c.article_id = $2 ORDER BY c.created_at DESC, c.id DESC`, [
    viewerId ?? 0,
    id,
  ]);
  return rows.map(toCommentDto);
}

export async function addComment(slug: string, userId: number, input: { body?: unknown }): Promise<CommentDto> {
  const id = await articleId(slug);
  if (isBlank(input.body)) throw invalid({ body: ["can't be blank"] });
  const sql = await db();
  const [row] = await sql.unsafe(
    'INSERT INTO comments (article_id, author_id, body) VALUES ($1, $2, $3) RETURNING id',
    [id, userId, String(input.body)],
  );
  const [comment] = await sql.unsafe(`${COMMENT_SELECT} WHERE c.id = $2`, [userId, row.id]);
  return toCommentDto(comment as Row);
}

export async function deleteComment(slug: string, commentId: number, userId: number): Promise<void> {
  const id = await articleId(slug);
  const sql = await db();
  const [row] = Number.isInteger(commentId)
    ? await sql.unsafe('SELECT author_id AS "authorId" FROM comments WHERE id = $1 AND article_id = $2', [
        commentId,
        id,
      ])
    : [];
  if (!row) throw notFound('comment');
  if (row.authorId !== userId) throw forbidden('comment');
  await sql.unsafe('DELETE FROM comments WHERE id = $1', [commentId]);
}
