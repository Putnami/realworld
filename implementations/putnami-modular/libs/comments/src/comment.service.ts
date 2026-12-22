import type { ArticleService } from 'articles';
import type { Repository } from '@putnami/database';
import { domainError } from 'identity';
import type { Profile, ProfileService } from 'profiles';
import type { CommentsTable } from './comments.table';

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
  createdAt: Date | string;
  updatedAt: Date | string;
}

const iso = (value: Date | string): string => new Date(value).toISOString();

/** Comments on articles. Deleting an article deletes its comments. */
export class CommentService {
  constructor(
    private readonly articles: ArticleService,
    private readonly profiles: ProfileService,
    private readonly comments: Repository<typeof CommentsTable>,
  ) {
    articles.onDeleted((articleId) => this.deleteForArticle(articleId));
  }

  async list(slug: string, viewerId?: string): Promise<Comment[]> {
    const articleId = await this.articles.idOf(slug);
    const rows = await this.comments.sql<CommentRow[]>`
      SELECT * FROM comments WHERE article_id = ${articleId} ORDER BY created_at DESC, id DESC`;
    return this.present(rows, viewerId);
  }

  async add(authorId: string, slug: string, body: unknown): Promise<Comment> {
    const articleId = await this.articles.idOf(slug);
    if (typeof body !== 'string' || body.trim() === '') throw domainError(422, 'body', "can't be blank");
    const [row] = await this.comments.sql<CommentRow[]>`
      INSERT INTO comments (article_id, author_id, body) VALUES (${articleId}, ${authorId}, ${body}) RETURNING *`;
    return (await this.present([row as CommentRow], authorId))[0] as Comment;
  }

  async delete(userId: string, slug: string, commentId: number): Promise<void> {
    const articleId = await this.articles.idOf(slug);
    const comment = Number.isSafeInteger(commentId) ? await this.comments.get({ id: commentId }) : undefined;
    if (!comment || comment.articleId !== articleId) throw domainError(404, 'comment', 'not found');
    if (comment.authorId !== userId) throw domainError(403, 'comment', 'forbidden');
    await this.comments.delete({ id: commentId });
  }

  async deleteForArticle(articleId: string): Promise<void> {
    await this.comments.sql`DELETE FROM comments WHERE article_id = ${articleId}`;
  }

  private async present(rows: CommentRow[], viewerId?: string): Promise<Comment[]> {
    const authors = await this.profiles.profilesOf(
      rows.map((row) => row.authorId),
      viewerId,
    );
    return rows.map((row) => ({
      id: Number(row.id),
      createdAt: iso(row.createdAt),
      updatedAt: iso(row.updatedAt),
      body: row.body,
      author: authors.get(row.authorId) ?? { username: 'unknown', bio: null, image: null, following: false },
    }));
  }
}
