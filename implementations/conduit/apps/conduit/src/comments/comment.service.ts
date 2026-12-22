import type { Repository } from '@putnami/database';
import type { ArticleRef, ArticleService } from '../articles';
import type { BlockService } from '../blocks';
import { conduitError, type UserService } from '../identity';
import { atomically } from '../lib/transaction';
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

/** A comment as its author exports it, with the slug of its article. */
export interface CommentExport {
  id: number;
  article: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

interface CommentRow {
  id: number;
  articleId: string;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

/** Called with each new comment and its article. */
export type CommentAddedListener = (comment: { id: number; authorId: string }, article: ArticleRef) => Promise<void>;

/** Called with the id of each comment its author deletes. */
export type CommentDeletedListener = (commentId: number) => Promise<void>;

/** The comments of an article. */
export class CommentService {
  private readonly addedListeners: CommentAddedListener[] = [];
  private readonly deletedListeners: CommentDeletedListener[] = [];

  constructor(
    users: UserService,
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

  /** Subscribes to comment deletions; a deleted article or user drops its comments without a call. */
  onDelete(listener: CommentDeletedListener): void {
    this.deletedListeners.push(listener);
  }

  /** The comments of an article, oldest first, without those of the users the viewer blocks; 404 when the article is unknown. */
  async list(slug: string, viewerId?: string): Promise<Comment[]> {
    const article = await this.articles.ref(slug);
    const [rows, hidden] = await Promise.all([
      this.comments.find({ articleId: article.id }, { orderBy: 'id ASC' }),
      this.blocks.hiddenFrom(viewerId),
    ]);
    return this.toComments(
      rows.filter((row) => !hidden.includes(row.authorId)),
      viewerId,
    );
  }

  /** All the comments of a user, oldest first. */
  async exportOf(userId: string): Promise<CommentExport[]> {
    const conn = await this.comments.conn('read');
    const rows = await conn<CommentRow[]>`
      SELECT id, article_id, author_id, body, created_at, updated_at FROM comments
      WHERE author_id = ${userId} ORDER BY created_at, id
    `;
    const articles = await this.articles.titlesByIds(rows.map((row) => row.articleId));
    return rows.flatMap((row) => {
      const article = articles.get(row.articleId);
      if (!article) return [];
      return {
        id: row.id,
        article: article.slug,
        body: row.body,
        createdAt: new Date(row.createdAt).toISOString(),
        updatedAt: new Date(row.updatedAt).toISOString(),
      };
    });
  }

  /** The number of comments of each article that has some, by article id. */
  async countsByArticle(): Promise<Map<string, number>> {
    const conn = await this.comments.conn('read');
    const rows = await conn<{ articleId: string; count: number }[]>`
      SELECT article_id, count(*)::int AS count FROM comments GROUP BY article_id
    `;
    return new Map(rows.map((row) => [row.articleId, row.count]));
  }

  /** Comments an article; 403 when its author blocks the user. */
  async add(authorId: string, slug: string, body: unknown): Promise<Comment> {
    const article = await this.articles.openRef(slug, authorId);
    if (typeof body !== 'string' || body.trim() === '') throw conduitError(422, 'body', "can't be blank");
    const row = await atomically(async () => {
      const conn = await this.comments.conn();
      const [added] = await conn<CommentRow[]>`
        INSERT INTO comments (article_id, author_id, body) VALUES (${article.id}, ${authorId}, ${body})
        RETURNING id, article_id, author_id, body, created_at, updated_at
      `;
      for (const listener of this.addedListeners) await listener(added as CommentRow, article);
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
      for (const listener of this.deletedListeners) await listener(id);
      await this.comments.delete({ id });
    });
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
