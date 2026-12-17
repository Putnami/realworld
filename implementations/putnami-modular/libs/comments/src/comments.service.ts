import type { ArticleEvents, ArticleService } from 'articles';
import { forbidden, invalid, notFound } from 'kernel';
import type { Profile, ProfileService } from 'profiles';
import type { CommentRecord, CommentRepository } from './tables';

/** A comment as the API and the pages show it. */
export interface Comment {
  id: number;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: Profile;
}

/** Comments on articles: the public service of the comments domain. */
export class CommentService {
  constructor(
    private readonly comments: CommentRepository,
    private readonly articles: ArticleService,
    private readonly profiles: ProfileService,
    events: ArticleEvents,
  ) {
    // The comments of a deleted article go with it, without the articles domain knowing about comments.
    events.onDeleted((articleId) => this.comments.removeOfArticle(articleId));
  }

  async add(authorId: string, slug: string, input: { body?: unknown }): Promise<Comment> {
    const articleId = await this.articles.idOf(slug);
    if (typeof input.body !== 'string' || input.body.trim() === '') throw invalid({ body: ["can't be blank"] });
    const record = await this.comments.add(articleId, authorId, input.body);
    return (await this.decorate([record], authorId))[0] as Comment;
  }

  async list(slug: string, viewerId?: string): Promise<Comment[]> {
    const articleId = await this.articles.idOf(slug);
    return this.decorate(await this.comments.ofArticle(articleId), viewerId);
  }

  async delete(viewerId: string, slug: string, id: number): Promise<void> {
    const articleId = await this.articles.idOf(slug);
    const record = Number.isSafeInteger(id) ? await this.comments.byId(articleId, id) : undefined;
    if (!record) throw notFound('comment');
    if (record.authorId !== viewerId) throw forbidden('comment');
    await this.comments.remove(record.id);
  }

  private async decorate(records: CommentRecord[], viewerId?: string): Promise<Comment[]> {
    const authors = await this.profiles.profilesOf(
      records.map((r) => r.authorId),
      viewerId,
    );
    return records.map((record) => ({
      id: record.id,
      body: record.body,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      author: authors.get(record.authorId) ?? { username: '', bio: null, image: null, following: false },
    }));
  }
}
