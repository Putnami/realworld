import type { ArticleService } from '../articles/articles.service';
import type { BookmarksRepository } from './bookmarks.table';

export interface Bookmark {
  slug: string;
  createdAt: string;
}

/** The bookmarks domain: a user's private reading list. */
export class BookmarkService {
  constructor(
    private readonly bookmarks: BookmarksRepository,
    private readonly articles: ArticleService,
  ) {}

  async add(slug: string, userId: number): Promise<Bookmark> {
    const articleId = await this.articles.idOf(slug);
    const createdAt = await this.bookmarks.add(userId, articleId);
    return { slug, createdAt: createdAt.toISOString() };
  }

  async remove(slug: string, userId: number): Promise<void> {
    await this.bookmarks.remove(userId, await this.articles.idOf(slug));
  }

  async has(slug: string, userId: number): Promise<boolean> {
    return this.bookmarks.has(userId, await this.articles.idOf(slug));
  }

  /** The user's bookmarked articles, newest bookmark first, in the list shape of the articles API. */
  list(userId: number, query: { limit?: unknown; offset?: unknown }) {
    return this.articles.bookmarked(userId, query);
  }
}
