import type { ArticleEvents, ArticlePage, ArticleService } from 'articles';
import type { BookmarkRepository } from './tables';

/** A bookmark as the API answers it. */
export interface Bookmark {
  slug: string;
  createdAt: string;
}

/**
 * Private bookmarks: a user's reading list. Not counted and not shown on the
 * article; a deleted article leaves the lists through `ArticleEvents`.
 */
export class BookmarkService {
  constructor(
    private readonly bookmarks: BookmarkRepository,
    private readonly articles: ArticleService,
    events: ArticleEvents,
  ) {
    events.onDeleted((articleId) => this.bookmarks.removeOfArticle(articleId));
  }

  /** Bookmarks the article of `slug`; twice keeps one bookmark and answers its first date. 404 `article` for an unknown slug. */
  async bookmark(userId: string, slug: string): Promise<Bookmark> {
    const articleId = await this.articles.idOf(slug);
    return { slug, createdAt: await this.bookmarks.add(userId, articleId) };
  }

  /** Removes the bookmark, if any. 404 `article` for an unknown slug. */
  async unbookmark(userId: string, slug: string): Promise<void> {
    await this.bookmarks.remove(userId, await this.articles.idOf(slug));
  }

  async isBookmarked(userId: string, slug: string): Promise<boolean> {
    return this.bookmarks.has(userId, await this.articles.idOf(slug));
  }

  /** The user's bookmarked articles, newest bookmark first, as article lists show them. */
  async list(userId: string, page: { limit: number; offset: number }): Promise<ArticlePage> {
    const { ids, total } = await this.bookmarks.page(userId, page.limit, page.offset);
    return { articles: await this.articles.byIds(ids, userId), articlesCount: total };
  }
}
