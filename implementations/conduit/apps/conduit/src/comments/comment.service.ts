import type { Repository } from '@putnami/database';
import type { ArticleRef, ArticleService } from '../articles';
import type { BlockService } from '../blocks';
import { conduitError, type UserService } from '../identity';
import { inTransaction } from '../lib/transaction';
import type { Profile, ProfileService } from '../profiles';
import type { CommentsTable } from './comments.table';

/** A comment as the RealWorld API shows it. */
export interface Comment {
  id: number;
  createdAt: string;
  updatedAt: string;
  body: string;
  author: Profile;
}

/** A comment as its author wrote it, on the article of this slug. */
export interface OwnComment extends Omit<Comment, 'author'> {
  article: string;
}

/** A comment that was just added, and the article it is on. */
export interface AddedComment {
  id: number;
  authorId: string;
  article: ArticleRef;
}

/** Called with each new comment, in its transaction. */
export type CommentAddedListener = (comment: AddedComment) => Promise<void>;

/** Called with the id of each comment its author deletes, in the transaction of its deletion. */
export type CommentDeletedListener = (commentId: number) => Promise<void>;

interface CommentRow {
  id: number;
  articleId: string;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

/** The comments of an article. */
export class CommentService {
  private readonly addedListeners: CommentAddedListener[] = [];
  private readonly deletedListeners: CommentDeletedListener[] = [];

  constructor(
    private readonly users: UserService,
    private readonly articles: ArticleService,
    private readonly profiles: ProfileService,
    private readonly blocks: BlockService,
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
   * Subscribes to the comments their authors delete one by one; the deletion of an article is
   * `ArticleService.onDelete`, and that of a user `UserService.onDelete`.
   */
  onDelete(listener: CommentDeletedListener): void {
    this.deletedListeners.push(listener);
  }

  /** The comments of an article, oldest first, without those of the users the viewer blocked; 404 when it is unknown. */
  async list(slug: string, viewerId?: string): Promise<Comment[]> {
    const article = await this.articles.ref(slug);
    const [rows, blocked] = await Promise.all([
      this.comments.find({ articleId: article.id }, { orderBy: 'id ASC' }),
      this.blocks.blockedIds(viewerId),
    ]);
    return this.toComments(
      rows.filter((row) => !blocked.includes(row.authorId)),
      viewerId,
    );
  }

  /** Comments on an article; 403 when its author blocked the user. */
  async add(authorId: string, slug: string, body: unknown): Promise<Comment> {
    const article = await this.articles.openRef(authorId, slug);
    if (typeof body !== 'string' || body.trim() === '') throw conduitError(422, 'body', "can't be blank");
    const row = await inTransaction(async () => {
      await this.users.hold(authorId);
      await this.articles.hold(article.id);
      const conn = await this.comments.conn();
      const [added] = await conn<[CommentRow]>`
        INSERT INTO comments (article_id, author_id, body) VALUES (${article.id}, ${authorId}, ${body})
        RETURNING id, article_id, author_id, body, created_at, updated_at
      `;
      for (const listener of this.addedListeners) await listener({ id: added.id, authorId, article });
      return added;
    });
    const [comment] = await this.toComments([row], authorId);
    return comment as Comment;
  }

  async delete(userId: string, slug: string, id: number): Promise<void> {
    const article = await this.articles.ref(slug);
    const row = Number.isSafeInteger(id) ? await this.comments.findOne({ id, articleId: article.id }) : undefined;
    if (!row) throw conduitError(404, 'comment', 'not found');
    if (row.authorId !== userId) throw conduitError(403, 'comment', 'forbidden');
    await inTransaction(async () => {
      await this.comments.delete({ id });
      for (const listener of this.deletedListeners) await listener(id);
    });
  }

  /** Every comment of a user, oldest first. */
  async allBy(authorId: string): Promise<OwnComment[]> {
    const conn = await this.comments.conn('read');
    const rows = await conn<CommentRow[]>`
      SELECT id, article_id, author_id, body, created_at, updated_at FROM comments
      WHERE author_id = ${authorId} ORDER BY id
    `;
    const slugs = await this.articles.slugsOf(rows.map((row) => row.articleId));
    return rows.flatMap(({ id, articleId, body, createdAt, updatedAt }) => {
      const article = slugs.get(articleId);
      if (article === undefined) return [];
      const dates = { createdAt: new Date(createdAt).toISOString(), updatedAt: new Date(updatedAt).toISOString() };
      return [{ id, article, body, ...dates }];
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
    const conn = await this.comments.conn();
    await conn`DELETE FROM comments WHERE author_id = ${userId}`;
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
