import type { Repository } from '@putnami/database';
import type { ArticlePage, ArticleService } from 'articles';
import type { BookmarksTable } from './bookmarks.table';

/** A bookmark as the API answers it. */
export interface Bookmark {
  slug: string;
  createdAt: string;
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/** The bookmarks domain: articles a user keeps to read later, privately. */
export class BookmarkService {
  constructor(
    private readonly articles: ArticleService,
    private readonly bookmarks: Repository<typeof BookmarksTable>,
  ) {
    // An article's bookmarks go with it, in the transaction that deletes it.
    articles.onArticleDeleted(async (article) => {
      await this.bookmarks.delete({ articleId: article.id });
    });
  }

  /** Bookmarks an article; bookmarking it again keeps the first bookmark. 404 for an unknown slug. */
  async add(userId: string, slug: string): Promise<Bookmark> {
    const article = await this.articles.ref(slug);
    const existing = await this.bookmarks.get({ userId, articleId: article.id });
    if (existing) return { slug: article.slug, createdAt: new Date(existing.createdAt).toISOString() };
    const row = await this.bookmarks.save({ userId, articleId: article.id, createdAt: new Date().toISOString() });
    return { slug: article.slug, createdAt: new Date(row.createdAt).toISOString() };
  }

  /** Removes a bookmark, if there is one. 404 for an unknown slug. */
  async remove(userId: string, slug: string): Promise<void> {
    const article = await this.articles.ref(slug);
    await this.bookmarks.delete({ userId, articleId: article.id });
  }

  async isBookmarked(userId: string, slug: string): Promise<boolean> {
    const article = await this.articles.ref(slug);
    return this.bookmarks.exists({ userId, articleId: article.id });
  }

  /** The user's bookmarked articles, newest bookmark first, as an article list. */
  async list(userId: string, limit?: number, offset?: number): Promise<ArticlePage> {
    const l = limit !== undefined && Number.isInteger(limit) && limit >= 0 ? Math.min(limit, MAX_LIMIT) : DEFAULT_LIMIT;
    const o = offset !== undefined && Number.isInteger(offset) && offset >= 0 ? offset : 0;
    const all = await this.bookmarks.find({ userId }, { orderBy: 'createdAt DESC' });
    const page = all.slice(o, o + l);
    return {
      articles: await this.articles.summaries(
        page.map((b) => b.articleId),
        userId,
      ),
      articlesCount: all.length,
    };
  }
}
