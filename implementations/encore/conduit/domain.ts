// The Conduit domain: users, profiles, articles, comments and tags. Both the
// JSON API (api.ts) and the server-rendered pages (pages.ts) call it.
import { DatabaseError, ErrorCode } from "@encore.dev/sdk/storage/postgres";
import { db } from "./db";

/** A failure with an HTTP status and RealWorld's `{"errors": {...}}` body. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly errors: Record<string, string[]>,
  ) {
    super(Object.entries(errors).map(([k, v]) => `${k} ${v.join(", ")}`).join("; "));
  }
}

const notFound = (what: string) => new AppError(404, { [what]: ["not found"] });
const forbidden = (what: string) => new AppError(403, { [what]: ["forbidden"] });

export interface User {
  id: number;
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
}

export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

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

export interface Comment {
  id: number;
  createdAt: string;
  updatedAt: string;
  body: string;
  author: Profile;
}

// ---- Validation ----------------------------------------------------------

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

class Checker {
  errors: Record<string, string[]> = {};
  add(field: string, message: string) {
    (this.errors[field] ??= []).push(message);
  }
  /** A required, non-blank string; returns it or records an error. */
  required(input: Record<string, unknown>, field: string): string {
    const v = input[field];
    if (typeof v !== "string" || v.trim() === "") {
      this.add(field, "can't be blank");
      return "";
    }
    return v;
  }
  /** An optional string that must not be blank when present. */
  optional(input: Record<string, unknown>, field: string): string | undefined {
    if (!(field in input) || input[field] === undefined) return undefined;
    return this.required(input, field);
  }
  /** An optional nullable string; "" becomes null. */
  nullable(input: Record<string, unknown>, field: string): string | null | undefined {
    if (!(field in input) || input[field] === undefined) return undefined;
    const v = input[field];
    if (v === null) return null;
    if (typeof v !== "string") {
      this.add(field, "is invalid");
      return undefined;
    }
    return v.trim() === "" ? null : v;
  }
  email(field: string, v: string | undefined) {
    if (v && !EMAIL.test(v)) this.add(field, "is invalid");
  }
  password(field: string, v: string | undefined) {
    if (v && v.length < MIN_PASSWORD) this.add(field, `is too short (minimum is ${MIN_PASSWORD} characters)`);
  }
  done() {
    if (Object.keys(this.errors).length > 0) throw new AppError(422, this.errors);
  }
}

function isUniqueViolation(err: unknown): boolean {
  return err instanceof DatabaseError && err.code === ErrorCode.UniqueViolation;
}

// ---- Users and profiles ----------------------------------------------------

interface UserRow {
  id: number;
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
  password_hash: string;
}

const toUser = (r: UserRow): User => ({ id: r.id, username: r.username, email: r.email, bio: r.bio, image: r.image });

async function assertAvailable(username: string | undefined, email: string | undefined, exceptId = 0) {
  const taken = new Checker();
  if (username !== undefined) {
    const row = await db.queryRow`SELECT id FROM users WHERE username = ${username} AND id <> ${exceptId}`;
    if (row) taken.add("username", "has already been taken");
  }
  if (email !== undefined) {
    const row = await db.queryRow`SELECT id FROM users WHERE email = ${email} AND id <> ${exceptId}`;
    if (row) taken.add("email", "has already been taken");
  }
  if (Object.keys(taken.errors).length > 0) throw new AppError(409, taken.errors);
}

export async function registerUser(input: Record<string, unknown>): Promise<User> {
  const c = new Checker();
  const username = c.required(input, "username");
  const email = c.required(input, "email");
  const password = c.required(input, "password");
  c.email("email", email);
  c.password("password", password);
  c.done();
  await assertAvailable(username, email);
  const hash = await Bun.password.hash(password, { algorithm: "bcrypt", cost: 10 });
  try {
    const row = await db.queryRow<UserRow>`
      INSERT INTO users (username, email, password_hash) VALUES (${username}, ${email}, ${hash})
      RETURNING id, username, email, bio, image, password_hash`;
    return toUser(row!);
  } catch (err) {
    if (isUniqueViolation(err)) await assertAvailable(username, email);
    throw err;
  }
}

export async function loginUser(input: Record<string, unknown>): Promise<User> {
  const c = new Checker();
  const email = c.required(input, "email");
  const password = c.required(input, "password");
  c.email("email", email);
  c.done();
  const row = await db.queryRow<UserRow>`
    SELECT id, username, email, bio, image, password_hash FROM users WHERE email = ${email}`;
  if (!row || !(await Bun.password.verify(password, row.password_hash))) {
    throw new AppError(401, { credentials: ["invalid"] });
  }
  return toUser(row);
}

export async function getUser(id: number): Promise<User | null> {
  const row = await db.queryRow<UserRow>`SELECT id, username, email, bio, image, password_hash FROM users WHERE id = ${id}`;
  return row ? toUser(row) : null;
}

export async function updateUser(id: number, input: Record<string, unknown>): Promise<User> {
  const c = new Checker();
  const username = c.optional(input, "username");
  const email = c.optional(input, "email");
  const password = c.optional(input, "password");
  const bio = c.nullable(input, "bio");
  const image = c.nullable(input, "image");
  c.email("email", email);
  c.password("password", password);
  c.done();
  await assertAvailable(username, email, id);
  const hash = password === undefined ? null : await Bun.password.hash(password, { algorithm: "bcrypt", cost: 10 });
  const row = await db.queryRow<UserRow>`
    UPDATE users SET
      username = COALESCE(${username ?? null}, username),
      email = COALESCE(${email ?? null}, email),
      password_hash = COALESCE(${hash}, password_hash),
      bio = CASE WHEN ${bio !== undefined} THEN ${bio ?? null} ELSE bio END,
      image = CASE WHEN ${image !== undefined} THEN ${image ?? null} ELSE image END
    WHERE id = ${id}
    RETURNING id, username, email, bio, image, password_hash`;
  if (!row) throw new AppError(401, { token: ["is invalid"] });
  return toUser(row);
}

export async function getProfile(username: string, viewerId: number | null): Promise<Profile> {
  const row = await db.queryRow<Profile>`
    SELECT u.username, u.bio, u.image,
      EXISTS (SELECT 1 FROM follows f WHERE f.followee_id = u.id AND f.follower_id = ${viewerId}) AS following
    FROM users u WHERE u.username = ${username}`;
  if (!row) throw notFound("profile");
  return row;
}

export async function setFollowing(viewerId: number, username: string, follow: boolean): Promise<Profile> {
  const target = await db.queryRow<{ id: number }>`SELECT id FROM users WHERE username = ${username}`;
  if (!target) throw notFound("profile");
  if (follow) {
    if (target.id !== viewerId) {
      await db.exec`INSERT INTO follows (follower_id, followee_id) VALUES (${viewerId}, ${target.id}) ON CONFLICT DO NOTHING`;
    }
  } else {
    await db.exec`DELETE FROM follows WHERE follower_id = ${viewerId} AND followee_id = ${target.id}`;
  }
  return getProfile(username, viewerId);
}

// ---- Articles --------------------------------------------------------------

export interface ArticleFilter {
  tag?: string;
  author?: string;
  favorited?: string;
  /** Only articles by authors this user follows. */
  feedOf?: number;
  limit?: number;
  offset?: number;
}

interface ArticleRow {
  id: number;
  slug: string;
  title: string;
  description: string;
  body: string;
  created_at: Date;
  updated_at: Date;
  username: string;
  bio: string | null;
  image: string | null;
  tag_list: string[] | null;
  favorites_count: number;
  favorited: boolean;
  following: boolean;
}

const ARTICLE_SELECT = `
  SELECT a.id, a.slug, a.title, a.description, a.body, a.created_at, a.updated_at,
    u.username, u.bio, u.image,
    (SELECT array_agg(t.tag ORDER BY t.position) FROM article_tags t WHERE t.article_id = a.id) AS tag_list,
    (SELECT count(*)::int FROM favorites f WHERE f.article_id = a.id) AS favorites_count,
    EXISTS (SELECT 1 FROM favorites f WHERE f.article_id = a.id AND f.user_id = $1::int) AS favorited,
    EXISTS (SELECT 1 FROM follows fo WHERE fo.followee_id = a.author_id AND fo.follower_id = $1::int) AS following
  FROM articles a JOIN users u ON u.id = a.author_id`;

function toArticle(r: ArticleRow): Article {
  return {
    slug: r.slug,
    title: r.title,
    description: r.description,
    body: r.body,
    tagList: r.tag_list ?? [],
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
    favorited: r.favorited,
    favoritesCount: r.favorites_count,
    author: { username: r.username, bio: r.bio, image: r.image, following: r.following },
  };
}

export async function listArticles(
  filter: ArticleFilter,
  viewerId: number | null,
): Promise<{ articles: Article[]; articlesCount: number }> {
  const params: (string | number | null)[] = [viewerId];
  const where: string[] = [];
  const param = (v: string | number) => {
    params.push(v);
    return `$${params.length}`;
  };
  if (filter.tag !== undefined) {
    where.push(`EXISTS (SELECT 1 FROM article_tags t WHERE t.article_id = a.id AND t.tag = ${param(filter.tag)})`);
  }
  if (filter.author !== undefined) where.push(`u.username = ${param(filter.author)}`);
  if (filter.favorited !== undefined) {
    where.push(`EXISTS (SELECT 1 FROM favorites f JOIN users fu ON fu.id = f.user_id
      WHERE f.article_id = a.id AND fu.username = ${param(filter.favorited)})`);
  }
  if (filter.feedOf !== undefined) {
    where.push(`a.author_id IN (SELECT followee_id FROM follows WHERE follower_id = ${param(filter.feedOf)})`);
  }
  // $1 (the viewer) is referenced in every query so Postgres can type it.
  const whereSql = `WHERE ($1::int IS NULL OR TRUE)${where.map((w) => ` AND ${w}`).join("")}`;
  const limit = Math.min(Math.max(Math.trunc(filter.limit ?? 20), 0), 100);
  const offset = Math.max(Math.trunc(filter.offset ?? 0), 0);
  const rows = await db.rawQueryAll<ArticleRow>(
    `${ARTICLE_SELECT} ${whereSql} ORDER BY a.created_at DESC, a.id DESC LIMIT ${limit} OFFSET ${offset}`,
    ...params,
  );
  const count = await db.rawQueryRow<{ n: number }>(
    `SELECT count(*)::int AS n FROM articles a JOIN users u ON u.id = a.author_id ${whereSql}`,
    ...params,
  );
  return { articles: rows.map(toArticle), articlesCount: count?.n ?? 0 };
}

export async function getArticle(slug: string, viewerId: number | null): Promise<Article> {
  const row = await db.rawQueryRow<ArticleRow>(`${ARTICLE_SELECT} WHERE a.slug = $2`, viewerId, slug);
  if (!row) throw notFound("article");
  return toArticle(row);
}

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const suffix = Math.random().toString(36).slice(2, 8);
  return base ? `${base}-${suffix}` : suffix;
}

function readTags(c: Checker, input: Record<string, unknown>): string[] | undefined {
  if (!("tagList" in input) || input.tagList === undefined) return undefined;
  const v = input.tagList;
  if (!Array.isArray(v) || v.some((t) => typeof t !== "string")) {
    c.add("tagList", "is invalid");
    return undefined;
  }
  const tags: string[] = [];
  for (const t of v as string[]) {
    const tag = t.trim();
    if (tag && !tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

async function articleOwnedBy(slug: string, viewerId: number): Promise<number> {
  const row = await db.queryRow<{ id: number; author_id: number }>`SELECT id, author_id FROM articles WHERE slug = ${slug}`;
  if (!row) throw notFound("article");
  if (row.author_id !== viewerId) throw forbidden("article");
  return row.id;
}

export async function createArticle(authorId: number, input: Record<string, unknown>): Promise<Article> {
  const c = new Checker();
  const title = c.required(input, "title");
  const description = c.required(input, "description");
  const body = c.required(input, "body");
  const tags = readTags(c, input) ?? [];
  c.done();
  const slug = slugify(title);
  await using tx = await db.begin();
  const row = await tx.queryRow<{ id: number }>`
    INSERT INTO articles (slug, title, description, body, author_id)
    VALUES (${slug}, ${title}, ${description}, ${body}, ${authorId}) RETURNING id`;
  for (const [i, tag] of tags.entries()) {
    await tx.exec`INSERT INTO article_tags (article_id, tag, position) VALUES (${row!.id}, ${tag}, ${i})`;
  }
  await tx.commit();
  return getArticle(slug, authorId);
}

export async function updateArticle(viewerId: number, slug: string, input: Record<string, unknown>): Promise<Article> {
  const c = new Checker();
  const title = c.optional(input, "title");
  const description = c.optional(input, "description");
  const body = c.optional(input, "body");
  if ("tagList" in input && input.tagList === null) c.add("tagList", "can't be null");
  const tags = readTags(c, input);
  c.done();
  const id = await articleOwnedBy(slug, viewerId);
  await using tx = await db.begin();
  await tx.exec`
    UPDATE articles SET
      title = COALESCE(${title ?? null}, title),
      description = COALESCE(${description ?? null}, description),
      body = COALESCE(${body ?? null}, body),
      updated_at = clock_timestamp()
    WHERE id = ${id}`;
  if (tags !== undefined) {
    await tx.exec`DELETE FROM article_tags WHERE article_id = ${id}`;
    for (const [i, tag] of tags.entries()) {
      await tx.exec`INSERT INTO article_tags (article_id, tag, position) VALUES (${id}, ${tag}, ${i})`;
    }
  }
  await tx.commit();
  return getArticle(slug, viewerId);
}

export async function deleteArticle(viewerId: number, slug: string): Promise<void> {
  const id = await articleOwnedBy(slug, viewerId);
  await db.exec`DELETE FROM articles WHERE id = ${id}`;
}

export async function setFavorite(viewerId: number, slug: string, favorite: boolean): Promise<Article> {
  const row = await db.queryRow<{ id: number }>`SELECT id FROM articles WHERE slug = ${slug}`;
  if (!row) throw notFound("article");
  if (favorite) {
    await db.exec`INSERT INTO favorites (user_id, article_id) VALUES (${viewerId}, ${row.id}) ON CONFLICT DO NOTHING`;
  } else {
    await db.exec`DELETE FROM favorites WHERE user_id = ${viewerId} AND article_id = ${row.id}`;
  }
  return getArticle(slug, viewerId);
}

// ---- Comments --------------------------------------------------------------

interface CommentRow {
  id: number;
  body: string;
  created_at: Date;
  updated_at: Date;
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

const toComment = (r: CommentRow): Comment => ({
  id: r.id,
  createdAt: new Date(r.created_at).toISOString(),
  updatedAt: new Date(r.updated_at).toISOString(),
  body: r.body,
  author: { username: r.username, bio: r.bio, image: r.image, following: r.following },
});

async function articleId(slug: string): Promise<number> {
  const row = await db.queryRow<{ id: number }>`SELECT id FROM articles WHERE slug = ${slug}`;
  if (!row) throw notFound("article");
  return row.id;
}

async function commentsWhere(articleIdValue: number, commentId: number | null, viewerId: number | null) {
  return db.queryAll<CommentRow>`
    SELECT c.id, c.body, c.created_at, c.updated_at, u.username, u.bio, u.image,
      EXISTS (SELECT 1 FROM follows f WHERE f.followee_id = u.id AND f.follower_id = ${viewerId}) AS following
    FROM comments c JOIN users u ON u.id = c.author_id
    WHERE c.article_id = ${articleIdValue} AND (${commentId}::int IS NULL OR c.id = ${commentId})
    ORDER BY c.created_at, c.id`;
}

export async function listComments(slug: string, viewerId: number | null): Promise<Comment[]> {
  const id = await articleId(slug);
  return (await commentsWhere(id, null, viewerId)).map(toComment);
}

export async function addComment(viewerId: number, slug: string, input: Record<string, unknown>): Promise<Comment> {
  const c = new Checker();
  const body = c.required(input, "body");
  c.done();
  const id = await articleId(slug);
  const row = await db.queryRow<{ id: number }>`
    INSERT INTO comments (article_id, author_id, body) VALUES (${id}, ${viewerId}, ${body}) RETURNING id`;
  const [comment] = await commentsWhere(id, row!.id, viewerId);
  return toComment(comment!);
}

export async function deleteComment(viewerId: number, slug: string, commentId: number): Promise<void> {
  const id = await articleId(slug);
  const row = Number.isSafeInteger(commentId)
    ? await db.queryRow<{ author_id: number }>`SELECT author_id FROM comments WHERE id = ${commentId} AND article_id = ${id}`
    : null;
  if (!row) throw notFound("comment");
  if (row.author_id !== viewerId) throw forbidden("comment");
  await db.exec`DELETE FROM comments WHERE id = ${commentId}`;
}

// ---- Tags ------------------------------------------------------------------

/** Every tag, most recently used first. */
export async function listTags(limit = 1000): Promise<string[]> {
  const rows = await db.queryAll<{ tag: string }>`
    SELECT t.tag FROM article_tags t JOIN articles a ON a.id = t.article_id
    GROUP BY t.tag ORDER BY max(a.created_at) DESC, t.tag LIMIT ${limit}`;
  return rows.map((r) => r.tag);
}
