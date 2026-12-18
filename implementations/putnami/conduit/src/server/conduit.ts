import type { Article, Comment, ErrorMap, Profile, User } from '../lib/types';
import type { UserRow } from '../db/schema';
import { signToken } from './auth';
import { ArticleRepository, CommentRepository, UserRepository, type ArticleFilters } from './repositories';

/** A refusal the API answers with `{ errors: { <field>: [<message>] } }` and the pages show in `.error-messages`. */
export class DomainError extends Error {
  constructor(
    readonly status: number,
    readonly errors: ErrorMap,
  ) {
    super(
      Object.entries(errors)
        .map(([k, v]) => `${k} ${v.join(', ')}`)
        .join('; '),
    );
  }
}

const fail = (status: number, field: string, message: string): never => {
  throw new DomainError(status, { [field]: [message] });
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Input = Record<string, unknown> | undefined | null;

const isBlank = (value: unknown) => typeof value !== 'string' || value.trim() === '';
const nullable = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value : null);

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return base || 'article';
}

function tagList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const tags: string[] = [];
  for (const raw of value) {
    if (typeof raw !== 'string') continue;
    const tag = raw.trim();
    if (tag && !tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

/** The Conduit domain: the API endpoints and the web loaders and actions all go through it. */
export class ConduitService {
  constructor(
    private readonly users: UserRepository = new UserRepository(),
    private readonly articles: ArticleRepository = new ArticleRepository(),
    private readonly commentRepo: CommentRepository = new CommentRepository(),
  ) {}

  private async toUser(row: UserRow): Promise<User> {
    return {
      email: row.email,
      token: await signToken({ id: row.id, username: row.username }),
      username: row.username,
      bio: row.bio ?? null,
      image: row.image ?? null,
    };
  }

  private async userRow(id: number): Promise<UserRow> {
    const row = await this.users.get({ id });
    if (!row) return fail(401, 'token', 'is invalid');
    return row;
  }

  async register(input: Input): Promise<User> {
    const username = input?.['username'];
    const email = input?.['email'];
    const password = input?.['password'];
    if (isBlank(username)) fail(422, 'username', "can't be blank");
    if (isBlank(email)) fail(422, 'email', "can't be blank");
    if (!EMAIL.test(String(email).trim())) fail(422, 'email', 'is invalid');
    if (isBlank(password)) fail(422, 'password', "can't be blank");
    const name = String(username).trim();
    const mail = String(email).trim().toLowerCase();
    if (await this.users.findOne({ username: name })) fail(409, 'username', 'has already been taken');
    if (await this.users.findOne({ email: mail })) fail(409, 'email', 'has already been taken');
    const row = await this.users.insert({
      username: name,
      email: mail,
      passwordHash: await Bun.password.hash(String(password)),
    });
    return this.toUser(row);
  }

  async login(input: Input): Promise<User> {
    const email = input?.['email'];
    const password = input?.['password'];
    if (isBlank(email)) fail(422, 'email', "can't be blank");
    if (!EMAIL.test(String(email).trim())) fail(422, 'email', 'is invalid');
    if (isBlank(password)) fail(422, 'password', "can't be blank");
    const row = await this.users.findOne({ email: String(email).trim().toLowerCase() });
    if (!row || !(await Bun.password.verify(String(password), row.passwordHash))) {
      fail(401, 'credentials', 'invalid');
    }
    return this.toUser(row as UserRow);
  }

  async currentUser(userId: number): Promise<User> {
    return this.toUser(await this.userRow(userId));
  }

  async updateUser(userId: number, input: Input): Promise<User> {
    const row = await this.userRow(userId);
    const next: UserRow = { ...row };
    if (input && 'username' in input) {
      if (isBlank(input['username'])) fail(422, 'username', "can't be blank");
      const name = String(input['username']).trim();
      if (name !== row.username) {
        if (await this.users.findOne({ username: name })) fail(409, 'username', 'has already been taken');
        next.username = name;
      }
    }
    if (input && 'email' in input) {
      if (isBlank(input['email'])) fail(422, 'email', "can't be blank");
      const mail = String(input['email']).trim().toLowerCase();
      if (!EMAIL.test(mail)) fail(422, 'email', 'is invalid');
      if (mail !== row.email) {
        if (await this.users.findOne({ email: mail })) fail(409, 'email', 'has already been taken');
        next.email = mail;
      }
    }
    if (input && 'password' in input) {
      const password = input['password'];
      if (isBlank(password)) fail(422, 'password', "can't be blank");
      if (String(password).length < 8) fail(422, 'password', 'is too short (minimum is 8 characters)');
      next.passwordHash = await Bun.password.hash(String(password));
    }
    if (input && 'bio' in input) next.bio = nullable(input['bio']) ?? undefined;
    if (input && 'image' in input) next.image = nullable(input['image']) ?? undefined;
    return this.toUser(await this.users.save(next));
  }

  async profile(username: string, viewerId: number | null): Promise<Profile> {
    const found = await this.users.profile(username, viewerId);
    if (!found) return fail(404, 'profile', 'not found');
    const { id: _id, ...profile } = found;
    return profile;
  }

  async follow(username: string, viewerId: number, follow: boolean): Promise<Profile> {
    const found = await this.users.profile(username, viewerId);
    if (!found) return fail(404, 'profile', 'not found');
    if (follow && found.id !== viewerId) await this.users.follow(viewerId, found.id);
    if (!follow) await this.users.unfollow(viewerId, found.id);
    return this.profile(username, viewerId);
  }

  listArticles(filters: ArticleFilters, viewerId: number | null) {
    return this.articles.list(filters, viewerId);
  }

  async article(slug: string, viewerId: number | null) {
    const found = await this.articles.bySlug(slug, viewerId);
    if (!found) return fail(404, 'article', 'not found');
    return found;
  }

  private publicArticle(found: Article & { id: number; authorId: number }): Article {
    const { id: _id, authorId: _authorId, ...article } = found;
    return article;
  }

  async getArticle(slug: string, viewerId: number | null): Promise<Article> {
    return this.publicArticle(await this.article(slug, viewerId));
  }

  async createArticle(userId: number, input: Input): Promise<Article> {
    const title = input?.['title'];
    const description = input?.['description'];
    const body = input?.['body'];
    if (isBlank(title)) fail(422, 'title', "can't be blank");
    if (isBlank(description)) fail(422, 'description', "can't be blank");
    if (isBlank(body)) fail(422, 'body', "can't be blank");
    const base = slugify(String(title));
    let slug = base;
    while (await this.articles.slugTaken(slug)) slug = `${base}-${Math.random().toString(36).slice(2, 8)}`;
    await this.articles.insert({
      slug,
      title: String(title).trim(),
      description: String(description).trim(),
      body: String(body),
      tagList: tagList(input?.['tagList']),
      authorId: userId,
    });
    return this.getArticle(slug, userId);
  }

  async updateArticle(userId: number, slug: string, input: Input): Promise<Article> {
    const found = await this.article(slug, userId);
    if (found.authorId !== userId) fail(403, 'article', 'forbidden');
    const next = { title: found.title, description: found.description, body: found.body ?? '', tagList: found.tagList };
    for (const field of ['title', 'description', 'body'] as const) {
      if (input && field in input) {
        if (isBlank(input[field])) fail(422, field, "can't be blank");
        next[field] = field === 'body' ? String(input[field]) : String(input[field]).trim();
      }
    }
    if (input && 'tagList' in input) {
      if (!Array.isArray(input['tagList'])) fail(422, 'tagList', 'must be an array');
      next.tagList = tagList(input['tagList']);
    }
    await this.articles.update(found.id, next);
    return this.getArticle(slug, userId);
  }

  async deleteArticle(userId: number, slug: string): Promise<void> {
    const found = await this.article(slug, userId);
    if (found.authorId !== userId) fail(403, 'article', 'forbidden');
    await this.articles.remove(found.id);
  }

  async favorite(userId: number, slug: string, favorite: boolean): Promise<Article> {
    const found = await this.article(slug, userId);
    if (favorite) await this.articles.favorite(userId, found.id);
    else await this.articles.unfavorite(userId, found.id);
    return this.getArticle(slug, userId);
  }

  async comments(slug: string, viewerId: number | null): Promise<Comment[]> {
    const found = await this.article(slug, viewerId);
    return this.commentRepo.forArticle(found.id, viewerId);
  }

  async addComment(userId: number, slug: string, input: Input): Promise<Comment> {
    const found = await this.article(slug, userId);
    const body = input?.['body'];
    if (isBlank(body)) fail(422, 'body', "can't be blank");
    return this.commentRepo.insert(found.id, userId, String(body).trim());
  }

  async deleteComment(userId: number, slug: string, commentId: number): Promise<void> {
    const found = await this.article(slug, userId);
    const comment = await this.commentRepo.get({ id: commentId });
    if (!comment || comment.articleId !== found.id) return fail(404, 'comment', 'not found');
    if (comment.authorId !== userId) fail(403, 'comment', 'forbidden');
    await this.commentRepo.delete({ id: commentId });
  }

  tags(): Promise<string[]> {
    return this.articles.tags();
  }
}
