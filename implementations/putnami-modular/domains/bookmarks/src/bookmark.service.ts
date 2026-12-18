import type { ArticleService, ArticleSummary } from 'articles';
import type { Page, PageRequest } from 'kernel';
import type { BookmarksRepository } from './bookmarks.repository';

export interface Bookmark {
  slug: string;
  createdAt: string;
}

/** Private reading lists: not counted, not shown on the article, visible to their owner only. */
export class BookmarkService {
  constructor(
    private readonly bookmarks: BookmarksRepository,
    private readonly articles: ArticleService,
  ) {
    // A deleted article leaves no bookmark behind, in the same transaction.
    articles.onArticleDeleted((articleId) => this.bookmarks.removeOfArticle(articleId));
  }

  async add(userId: number, slug: string): Promise<Bookmark> {
    const article = await this.articles.resolve(slug);
    const createdAt = await this.bookmarks.add(userId, article.id);
    return { slug, createdAt: new Date(createdAt).toISOString() };
  }

  async remove(userId: number, slug: string): Promise<void> {
    const article = await this.articles.resolve(slug);
    await this.bookmarks.remove(userId, article.id);
  }

  async isBookmarked(userId: number, slug: string): Promise<boolean> {
    const article = await this.articles.resolve(slug);
    return this.bookmarks.isBookmarked(userId, article.id);
  }

  /** The bookmarked articles, newest bookmark first, in the list shape of the articles domain. */
  async list(userId: number, page: PageRequest): Promise<Page<ArticleSummary>> {
    const { articleIds, total } = await this.bookmarks.page(userId, page.limit, page.offset);
    return { items: await this.articles.byIds(articleIds, userId), total };
  }
}
