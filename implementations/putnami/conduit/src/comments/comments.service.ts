import { database } from '@putnami/database';
import type { ArticleService } from '../articles/articles.service';
import { forbidden, notFound } from '../lib/errors';
import type { Profile } from '../users/users.service';

export interface Comment {
  id: number;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: Profile;
}

interface CommentRow {
  id: number;
  body: string;
  createdAt: Date;
  updatedAt: Date;
  authorId: string;
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

const NO_VIEWER = '00000000-0000-0000-0000-000000000000';

/** The comments domain: the comments of an article, oldest first. */
export class CommentService {
  constructor(private readonly articles: ArticleService) {}

  async list(slug: string, viewer: string | null): Promise<Comment[]> {
    const articleId = await this.articles.idOf(slug);
    return (await this.rows(articleId, viewer)).map(toComment);
  }

  async add(slug: string, viewer: string, body: string): Promise<Comment> {
    const articleId = await this.articles.idOf(slug);
    const db = await database();
    const [created] = await db<{ id: number }[]>`
      INSERT INTO comments (article_id, author_id, body) VALUES (${articleId}, ${viewer}, ${body}) RETURNING id`;
    const row = (await this.rows(articleId, viewer)).find((comment) => comment.id === created?.id);
    if (!row) throw new Error('The comment was not created');
    return toComment(row);
  }

  async remove(slug: string, viewer: string, id: number): Promise<void> {
    const articleId = await this.articles.idOf(slug);
    const db = await database();
    const [row] = await db<{ authorId: string }[]>`
      SELECT author_id FROM comments WHERE id = ${id} AND article_id = ${articleId}`;
    if (!row) throw notFound('comment');
    if (row.authorId !== viewer) throw forbidden('comment');
    await db`DELETE FROM comments WHERE id = ${id}`;
  }

  private async rows(articleId: number, viewer: string | null): Promise<CommentRow[]> {
    const db = await database();
    return db<CommentRow[]>`
      SELECT c.id, c.body, c.created_at, c.updated_at, c.author_id, u.username, u.bio, u.image,
        EXISTS (SELECT 1 FROM follows fo WHERE fo.follower_id = ${viewer ?? NO_VIEWER} AND fo.followee_id = c.author_id) AS following
      FROM comments c JOIN users u ON u.id = c.author_id
      WHERE c.article_id = ${articleId}
      ORDER BY c.created_at ASC, c.id ASC`;
  }
}

function toComment(row: CommentRow): Comment {
  return {
    id: row.id,
    body: row.body,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
    author: { username: row.username, bio: row.bio, image: row.image, following: row.following },
  };
}
