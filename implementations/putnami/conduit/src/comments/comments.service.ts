import type { Repository } from '@putnami/database';
import type { ArticlesTable } from '../articles';
import { forbidden, notFound } from '../lib';
import { required } from '../users';
import type { CommentsTable } from './comments.table';

/** The `comment` of the RealWorld API, as the viewer sees it. */
export interface Comment {
  id: number;
  createdAt: string;
  updatedAt: string;
  body: string;
  author: { username: string; bio: string | null; image: string | null; following: boolean };
}

interface CommentViewRow {
  id: number;
  createdAt: Date | string;
  updatedAt: Date | string;
  body: string;
  authorUsername: string;
  authorBio: string | null;
  authorImage: string | null;
  following: boolean;
}

const iso = (value: Date | string) => (value instanceof Date ? value : new Date(value)).toISOString();

const toComment = (row: CommentViewRow): Comment => ({
  id: row.id,
  createdAt: iso(row.createdAt),
  updatedAt: iso(row.updatedAt),
  body: row.body,
  author: { username: row.authorUsername, bio: row.authorBio, image: row.authorImage, following: row.following },
});

/** The comments of the articles. */
export class CommentService {
  constructor(
    private readonly comments: Repository<typeof CommentsTable>,
    private readonly articles: Repository<typeof ArticlesTable>,
  ) {}

  async list(slug: string, viewerId?: number): Promise<Comment[]> {
    const articleId = await this.articleId(slug);
    const rows = await this.comments.sql<CommentViewRow[]>`
      SELECT c.id, c.created_at, c.updated_at, c.body,
        u.username AS author_username, u.bio AS author_bio, u.image AS author_image,
        EXISTS (SELECT 1 FROM follows fo WHERE fo.followee_id = c.author_id AND fo.follower_id = ${viewerId ?? 0}) AS following
      FROM comments c JOIN users u ON u.id = c.author_id
      WHERE c.article_id = ${articleId}
      ORDER BY c.created_at DESC, c.id DESC`;
    return rows.map(toComment);
  }

  async add(slug: string, authorId: number, input: { body?: unknown }): Promise<Comment> {
    const body = required(input.body, 'body');
    const articleId = await this.articleId(slug);
    const [row] = await this.comments.sql<{ id: number }[]>`
      INSERT INTO comments (article_id, author_id, body) VALUES (${articleId}, ${authorId}, ${body}) RETURNING id`;
    const comment = (await this.list(slug, authorId)).find((c) => c.id === row?.id);
    if (!comment) throw notFound('comment');
    return comment;
  }

  async remove(slug: string, id: number, userId: number): Promise<void> {
    const articleId = await this.articleId(slug);
    const comment = await this.comments.get({ id });
    if (!comment || comment.articleId !== articleId) throw notFound('comment');
    if (comment.authorId !== userId) throw forbidden('comment');
    await this.comments.delete({ id });
  }

  private async articleId(slug: string): Promise<number> {
    const article = await this.articles.findOne({ slug });
    if (!article) throw notFound('article');
    return article.id;
  }
}
