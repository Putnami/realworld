import type { ArticleService } from '../articles/articles.service';
import { forbidden, notFound } from '../domain/errors';
import type { Comment } from '../lib/types';
import type { CommentRepository } from './comments.repository';

/** The comments of an article: list, add, and delete by their author. */
export class CommentService {
  constructor(
    private readonly comments: CommentRepository,
    private readonly articles: ArticleService,
  ) {}

  async list(slug: string, viewerId?: string): Promise<Comment[]> {
    return this.comments.ofArticle(await this.articles.idOf(slug), viewerId);
  }

  async add(slug: string, authorId: string, body: string): Promise<Comment> {
    const articleId = await this.articles.idOf(slug);
    const id = await this.comments.insert(articleId, authorId, body);
    const [comment] = await this.comments.ofArticle(articleId, authorId, id);
    if (!comment) throw notFound('comment');
    return comment;
  }

  async remove(slug: string, userId: string, id: number): Promise<void> {
    const articleId = await this.articles.idOf(slug);
    const comment = Number.isInteger(id) ? await this.comments.get({ id }) : undefined;
    if (!comment || comment.articleId !== articleId) throw notFound('comment');
    if (comment.authorId !== userId) throw forbidden('comment');
    await this.comments.delete({ id });
  }
}
