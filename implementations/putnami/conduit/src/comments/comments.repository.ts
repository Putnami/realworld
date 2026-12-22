import { Repository } from '@putnami/database';
import type { Comment } from '../lib/types';
import { CommentsTable } from './comments.table';

interface CommentQueryRow {
  id: number;
  body: string;
  createdAt: Date | string;
  updatedAt: Date | string;
  authorUsername: string;
  authorBio: string | null;
  authorImage: string | null;
  authorFollowing: boolean;
}

const iso = (value: Date | string) => (value instanceof Date ? value.toISOString() : new Date(value).toISOString());

/** Reads and writes the comments of articles. */
export class CommentRepository extends Repository<typeof CommentsTable> {
  constructor() {
    super(CommentsTable);
  }

  async ofArticle(articleId: string, viewerId: string | undefined, commentId?: number): Promise<Comment[]> {
    const viewer = viewerId ?? null;
    const only = commentId ?? null;
    const rows = await this.sql<CommentQueryRow[]>`
      SELECT c.id, c.body, c.created_at, c.updated_at,
        u.username AS author_username, u.bio AS author_bio, u.image AS author_image,
        EXISTS(SELECT 1 FROM follows fo WHERE fo.followee_id = u.id AND fo.follower_id = ${viewer}::uuid) AS author_following
      FROM comments c JOIN users u ON u.id = c.author_id
      WHERE c.article_id = ${articleId} AND (${only}::int IS NULL OR c.id = ${only}::int)
      ORDER BY c.created_at DESC, c.id DESC`;
    return rows.map((row) => ({
      id: row.id,
      createdAt: iso(row.createdAt),
      updatedAt: iso(row.updatedAt),
      body: row.body,
      author: {
        username: row.authorUsername,
        bio: row.authorBio,
        image: row.authorImage,
        following: row.authorFollowing,
      },
    }));
  }

  async insert(articleId: string, authorId: string, body: string): Promise<number> {
    const rows = await this.sql<{ id: number }[]>`
      INSERT INTO comments (article_id, author_id, body) VALUES (${articleId}, ${authorId}, ${body}) RETURNING id`;
    const row = rows[0];
    if (!row) throw new Error('INSERT ... RETURNING id returned no row');
    return row.id;
  }
}
