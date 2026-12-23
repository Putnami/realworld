import type { Repository } from '@putnami/database';
import type { ArticleService } from 'articles';
import { forbidden, invalid, isBlank, notFound } from 'kernel';
import type { Profile, ProfileService } from 'profiles';
import type { CommentRow, CommentsTable } from './comments.table';

export interface Comment {
  id: number;
  createdAt: string;
  updatedAt: string;
  body: string;
  author: Profile;
}

/** Comments on articles. */
export class CommentService {
  constructor(
    private readonly comments: Repository<typeof CommentsTable>,
    private readonly articles: ArticleService,
    private readonly profiles: ProfileService,
  ) {
    articles.onDelete((articleId) => this.removeAllOf(articleId));
  }

  async list(slug: string, viewerId?: string): Promise<Comment[]> {
    const articleId = await this.articles.idOf(slug);
    const rows = await this.comments.find({ articleId }, { orderBy: 'createdAt DESC, id DESC' });
    return this.views(rows, viewerId);
  }

  async add(authorId: string, slug: string, body: string | null | undefined): Promise<Comment> {
    const articleId = await this.articles.idOf(slug);
    if (isBlank(body)) throw invalid('body', "can't be blank");
    const conn = await this.comments.conn();
    const [row] = await conn<{ id: number }[]>`
      INSERT INTO comments (article_id, author_id, body) VALUES (${articleId}, ${authorId}, ${body}) RETURNING id`;
    const saved = await this.comments.get({ id: row?.id as number });
    const [view] = await this.views([saved as CommentRow], authorId);
    return view as Comment;
  }

  async remove(userId: string, slug: string, commentId: number): Promise<void> {
    const articleId = await this.articles.idOf(slug);
    const comment = Number.isInteger(commentId) ? await this.comments.get({ id: commentId }) : undefined;
    if (!comment || comment.articleId !== articleId) throw notFound('comment');
    if (comment.authorId !== userId) throw forbidden('comment');
    await this.comments.delete({ id: commentId });
  }

  private async removeAllOf(articleId: string) {
    await this.comments.sql`DELETE FROM comments WHERE article_id = ${articleId}`;
  }

  private async views(rows: readonly CommentRow[], viewerId?: string): Promise<Comment[]> {
    const authors = await this.profiles.profilesOf(
      rows.map((r) => r.authorId),
      viewerId,
    );
    return rows.map((r) => ({
      id: r.id,
      createdAt: new Date(r.createdAt).toISOString(),
      updatedAt: new Date(r.updatedAt).toISOString(),
      body: r.body,
      author: authors.get(r.authorId) ?? { username: 'unknown', bio: null, image: null, following: false },
    }));
  }
}
