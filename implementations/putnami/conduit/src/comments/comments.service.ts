import type { ArticleService } from '../articles/articles.service';
import type { Author } from '../articles/articles.service';
import { blank, forbidden, notFound } from '../lib/errors';
import type { CommentRecord, CommentsRepository } from './comments.table';

export interface Comment {
  id: number;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: Author;
}

function toComment(row: CommentRecord): Comment {
  return {
    id: row.id,
    body: row.body,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
    author: {
      username: row.authorUsername,
      bio: row.authorBio,
      image: row.authorImage,
      following: row.authorFollowing,
    },
  };
}

/** The comments domain: the comments of an article. */
export class CommentService {
  constructor(
    private readonly comments: CommentsRepository,
    private readonly articles: ArticleService,
  ) {}

  async list(slug: string, viewerId?: number): Promise<Comment[]> {
    const articleId = await this.articles.idOf(slug);
    return (await this.comments.listFor(articleId, viewerId)).map(toComment);
  }

  async add(slug: string, authorId: number, input: Record<string, unknown>): Promise<Comment> {
    const articleId = await this.articles.idOf(slug);
    const body = input['body'];
    if (typeof body !== 'string' || body.trim() === '') throw blank('body');
    const id = await this.comments.insert(articleId, authorId, body);
    const [row] = await this.comments.listFor(articleId, authorId, id);
    return toComment(row as CommentRecord);
  }

  async remove(slug: string, id: number, userId: number): Promise<void> {
    const articleId = await this.articles.idOf(slug);
    const row = Number.isInteger(id) ? await this.comments.get({ id }) : undefined;
    if (!row || row.articleId !== articleId) throw notFound('comment');
    if (row.authorId !== userId) throw forbidden('comment');
    await this.comments.remove(id);
  }
}
