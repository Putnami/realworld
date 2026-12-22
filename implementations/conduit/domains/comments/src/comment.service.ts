import type { Repository } from '@putnami/database';
import type { ArticleRef, ArticleService } from 'articles';
import { atomically, conduitError, type UserService } from 'identity';
import type { Profile, ProfileService } from 'profiles';
import type { CommentsTable } from './comments.table';

/** A comment as the RealWorld API shows it. */
export interface Comment {
  id: number;
  createdAt: string;
  updatedAt: string;
  body: string;
  author: Profile;
}

interface CommentRow {
  id: number;
  articleId: string;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

/** A comment as its author takes it away; `article` is a slug. */
export interface ExportedComment {
  id: number;
  article: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

/** A comment was added to an article. */
export interface CommentAdded {
  id: number;
  authorId: string;
  article: ArticleRef;
}

/** Called with each new comment, in the transaction that adds it. */
export type CommentAddedListener = (comment: CommentAdded) => Promise<void>;

/** Called with the id of each comment its author deletes, in the transaction that deletes it. */
export type CommentDeletedListener = (commentId: number) => Promise<void>;

/** The comments of an article. */
export class CommentService {
  private readonly addedListeners: CommentAddedListener[] = [];
  private readonly deletedListeners: CommentDeletedListener[] = [];

  constructor(
    private readonly users: UserService,
    private readonly articles: ArticleService,
    private readonly profiles: ProfileService,
    private readonly comments: Repository<typeof CommentsTable>,
  ) {
    articles.onDelete((articleId) => this.dropArticle(articleId));
    users.onDelete((userId) => this.dropUser(userId));
  }

  /** Subscribes to new comments. */
  onAdd(listener: CommentAddedListener): void {
    this.addedListeners.push(listener);
  }

  /**
   * Subscribes to the comments their author deletes; those of a deleted article go with
   * `ArticleService.onDelete`, and those of a deleted user with `UserService.onDelete`.
   */
  onDelete(listener: CommentDeletedListener): void {
    this.deletedListeners.push(listener);
  }

  /** The comments of an article, oldest first, without those of the users the viewer blocks; 404 when unknown. */
  async list(slug: string, viewerId?: string): Promise<Comment[]> {
    const article = await this.articles.ref(slug);
    const rows = await this.comments.find({ articleId: article.id }, { orderBy: 'id ASC' });
    const blocked = new Set(await this.profiles.blockedIds(viewerId));
    return this.toComments(
      rows.filter((row) => !blocked.has(row.authorId)),
      viewerId,
    );
  }

  /** Adds a comment; 403 when the author of the article blocked the user. */
  async add(authorId: string, slug: string, body: unknown): Promise<Comment> {
    const row = await atomically(async () => {
      await this.users.holdSignedIn(authorId);
      const article = await this.articles.openRef(slug, authorId);
      if (typeof body !== 'string' || body.trim() === '') throw conduitError(422, 'body', "can't be blank");
      const [added] = await this.comments.sql<CommentRow[]>`
        INSERT INTO comments (article_id, author_id, body) VALUES (${article.id}, ${authorId}, ${body})
        RETURNING id, article_id, author_id, body, created_at, updated_at
      `;
      const { id } = added as CommentRow;
      for (const listener of this.addedListeners) await listener({ id, authorId, article });
      return added as CommentRow;
    });
    const [comment] = await this.toComments([row], authorId);
    return comment as Comment;
  }

  async delete(userId: string, slug: string, id: number): Promise<void> {
    const article = await this.articles.ref(slug);
    const row = Number.isSafeInteger(id) ? await this.comments.findOne({ id, articleId: article.id }) : undefined;
    if (!row) throw conduitError(404, 'comment', 'not found');
    if (row.authorId !== userId) throw conduitError(403, 'comment', 'forbidden');
    await atomically(async () => {
      await this.comments.delete({ id });
      for (const listener of this.deletedListeners) await listener(id);
    });
  }

  /** Every comment the user wrote, the oldest first. */
  async exportOf(userId: string): Promise<ExportedComment[]> {
    // A repository lists 1000 rows at most: an export has them all.
    const conn = await this.comments.conn('read');
    const rows = await conn<CommentRow[]>`
      SELECT id, article_id, author_id, body, created_at, updated_at FROM comments
      WHERE author_id = ${userId} ORDER BY id
    `;
    const slugs = await this.articles.slugsOf(rows.map((row) => row.articleId));
    return rows.flatMap((row) => {
      const article = slugs.get(row.articleId);
      if (!article) return [];
      const { id, body } = row;
      const createdAt = new Date(row.createdAt).toISOString();
      return [{ id, article, body, createdAt, updatedAt: new Date(row.updatedAt).toISOString() }];
    });
  }

  /** The number of comments of each commented article, by article id. */
  async countsByArticle(): Promise<Map<string, number>> {
    const conn = await this.comments.conn('read');
    const rows = await conn<{ articleId: string; count: number }[]>`
      SELECT article_id, count(*)::int AS count FROM comments GROUP BY article_id
    `;
    return new Map(rows.map((row) => [row.articleId, row.count]));
  }

  private async dropArticle(articleId: string): Promise<void> {
    const conn = await this.comments.conn();
    await conn`DELETE FROM comments WHERE article_id = ${articleId}`;
  }

  private async dropUser(userId: string): Promise<void> {
    await this.comments.sql`DELETE FROM comments WHERE author_id = ${userId}`;
  }

  private async toComments(rows: readonly CommentRow[], viewerId?: string): Promise<Comment[]> {
    const authors = await this.profiles.profilesOf(
      rows.map((row) => row.authorId),
      viewerId,
    );
    return rows.map((row) => ({
      id: row.id,
      createdAt: new Date(row.createdAt).toISOString(),
      updatedAt: new Date(row.updatedAt).toISOString(),
      body: row.body,
      author: authors.get(row.authorId) ?? { username: 'unknown', bio: null, image: null, following: false },
    }));
  }
}
