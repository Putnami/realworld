import type { Repository } from '@putnami/database';
import type { ArticleRef, ArticleService } from '../articles';
import type { BlockService } from '../blocks';
import { conduitError } from '../identity';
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

interface CommentRow {
  id: number;
  articleId: string;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

/** A comment as its author exports it, with the slug of its article. */
export type CommentExport = Omit<Comment, 'author'> & { article: string };

/** Called with the author, the id and the article of a new comment. */
export type CommentAddedListener = (authorId: string, commentId: number, article: ArticleRef) => Promise<void>;

/** Called with the id of a deleted comment. */
export type CommentDeletedListener = (commentId: number) => Promise<void>;

/** The comments of an article. */
export class CommentService {
  private readonly addedListeners: CommentAddedListener[] = [];
  private readonly deletedListeners: CommentDeletedListener[] = [];

  constructor(
    private readonly articles: ArticleService,
    private readonly profiles: ProfileService,
    private readonly blocks: BlockService,
    private readonly comments: Repository<typeof CommentsTable>,
  ) {
    articles.onDelete((articleId) => this.dropArticle(articleId));
  }

  /** Subscribes to new comments. */
  onAdd(listener: CommentAddedListener): void {
    this.addedListeners.push(listener);
  }

  /** Subscribes to deleted comments; those of a deleted article are not announced. */
  onDelete(listener: CommentDeletedListener): void {
    this.deletedListeners.push(listener);
  }

  /** The comments of an article, oldest first; 404 when the article is unknown. */
  async list(slug: string, viewerId?: string): Promise<Comment[]> {
    const article = await this.articles.ref(slug);
    const rows = await this.comments.find({ articleId: article.id }, { orderBy: 'id ASC' });
    const hidden = await this.blocks.blockedIds(viewerId);
    return this.toComments(
      rows.filter((row) => !hidden.includes(row.authorId)),
      viewerId,
    );
  }

  async add(authorId: string, slug: string, body: unknown): Promise<Comment> {
    const article = await this.articles.ref(slug);
    if (await this.blocks.isBlocked(article.authorId, authorId)) throw conduitError(403, 'article', 'forbidden');
    if (typeof body !== 'string' || body.trim() === '') throw conduitError(422, 'body', "can't be blank");
    const conn = await this.comments.conn();
    const [row] = await conn<CommentRow[]>`
      INSERT INTO comments (article_id, author_id, body) VALUES (${article.id}, ${authorId}, ${body})
      RETURNING id, article_id, author_id, body, created_at, updated_at
    `;
    await Promise.all(this.addedListeners.map((listener) => listener(authorId, (row as CommentRow).id, article)));
    const [comment] = await this.toComments([row as CommentRow], authorId);
    return comment as Comment;
  }

  async delete(userId: string, slug: string, id: number): Promise<void> {
    const article = await this.articles.ref(slug);
    const row = Number.isSafeInteger(id) ? await this.comments.findOne({ id, articleId: article.id }) : undefined;
    if (!row) throw conduitError(404, 'comment', 'not found');
    if (row.authorId !== userId) throw conduitError(403, 'comment', 'forbidden');
    await this.comments.delete({ id });
    await Promise.all(this.deletedListeners.map((listener) => listener(id)));
  }

  /** The number of comments of these articles, by article id; an article without any is absent. */
  async countsOf(articleIds: readonly string[]): Promise<Map<string, number>> {
    if (articleIds.length === 0) return new Map();
    const conn = await this.comments.conn('read');
    const rows = await conn<{ articleId: string; count: number }[]>`
      SELECT article_id AS "articleId", count(*)::int AS count FROM comments
      WHERE article_id::text = ANY(${[...articleIds]}::text[]) GROUP BY article_id
    `;
    return new Map(rows.map((row) => [row.articleId, row.count]));
  }

  /** The comments a user wrote, oldest first. */
  async exportOf(userId: string): Promise<CommentExport[]> {
    const rows = await this.comments.find({ authorId: userId }, { orderBy: 'id ASC' });
    const headings = await this.articles.headings(rows.map((row) => row.articleId));
    return rows.map((row) => ({
      id: row.id,
      article: headings.get(row.articleId)?.slug ?? '',
      body: row.body,
      createdAt: new Date(row.createdAt).toISOString(),
      updatedAt: new Date(row.updatedAt).toISOString(),
    }));
  }

  /** Drops the comments a user wrote. */
  async dropUser(userId: string): Promise<void> {
    await this.comments.deleteMany({ authorId: userId });
  }

  private async dropArticle(articleId: string): Promise<void> {
    const conn = await this.comments.conn();
    await conn`DELETE FROM comments WHERE article_id = ${articleId}`;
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
