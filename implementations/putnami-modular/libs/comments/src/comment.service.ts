import type { ArticleService } from 'articles';
import { conduitError } from 'identity';
import type { Profile, ProfileService } from 'profiles';
import type { CommentRepository } from './comment.repository';
import type { CommentRow } from './comments.table';

/** A comment as the RealWorld API answers it. */
export interface Comment {
  id: number;
  createdAt: string;
  updatedAt: string;
  body: string;
  author: Profile;
}

/** The comments domain: the comments of an article. */
export class CommentService {
  constructor(
    private readonly articles: ArticleService,
    private readonly profiles: ProfileService,
    private readonly comments: CommentRepository,
  ) {
    // An article's comments go with it, in the transaction that deletes it.
    articles.onArticleDeleted((article) => this.comments.deleteForArticle(article.id));
  }

  async list(slug: string, viewerId?: string): Promise<Comment[]> {
    const article = await this.articles.ref(slug);
    const rows = await this.comments.find({ articleId: article.id }, { orderBy: 'createdAt ASC' });
    return this.toComments(rows, viewerId);
  }

  async add(userId: string, slug: string, body: unknown): Promise<Comment> {
    const article = await this.articles.ref(slug);
    if (typeof body !== 'string' || body.trim() === '') throw conduitError(422, 'body', "can't be blank");
    const row = await this.comments.insert(article.id, userId, body);
    const [comment] = await this.toComments([row], userId);
    return comment as Comment;
  }

  async delete(userId: string, slug: string, commentId: number): Promise<void> {
    const article = await this.articles.ref(slug);
    const row = Number.isSafeInteger(commentId) ? await this.comments.get({ id: commentId }) : undefined;
    if (!row || row.articleId !== article.id) throw conduitError(404, 'comment', 'not found');
    if (row.authorId !== userId) throw conduitError(403, 'comment', 'forbidden');
    await this.comments.delete({ id: commentId });
  }

  private async toComments(rows: CommentRow[], viewerId?: string): Promise<Comment[]> {
    const authors = await this.profiles.profilesFor(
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
