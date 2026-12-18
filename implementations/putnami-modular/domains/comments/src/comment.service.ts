import type { ArticleService } from 'articles';
import { DomainError } from 'kernel';
import type { Profile, ProfileService } from 'profiles';
import type { CommentRecord, CommentsRepository } from './comments.repository';

export interface Comment {
  id: number;
  createdAt: string;
  updatedAt: string;
  body: string;
  author: Profile;
}

export class CommentService {
  constructor(
    private readonly comments: CommentsRepository,
    private readonly articles: ArticleService,
    private readonly profiles: ProfileService,
  ) {
    // The comments of a deleted article go with it, in the same transaction.
    articles.onArticleDeleted((articleId) => this.comments.removeOfArticle(articleId));
  }

  async list(slug: string, viewerId?: number): Promise<Comment[]> {
    const article = await this.articles.resolve(slug);
    return this.present(await this.comments.ofArticle(article.id), viewerId);
  }

  async add(authorId: number, slug: string, input: { body?: unknown }): Promise<Comment> {
    const article = await this.articles.resolve(slug);
    if (typeof input.body !== 'string' || input.body.trim() === '') throw DomainError.blank('body');
    const [comment] = await this.present([await this.comments.insert(article.id, authorId, input.body)], authorId);
    return comment as Comment;
  }

  async delete(userId: number, slug: string, commentId: number): Promise<void> {
    const article = await this.articles.resolve(slug);
    const comment = Number.isInteger(commentId) ? await this.comments.byId(article.id, commentId) : undefined;
    if (!comment) throw DomainError.notFound('comment');
    if (comment.authorId !== userId) throw DomainError.forbidden('comment');
    await this.comments.remove(comment.id);
  }

  private async present(rows: CommentRecord[], viewerId?: number): Promise<Comment[]> {
    const authors = await this.profiles.byUserIds(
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
