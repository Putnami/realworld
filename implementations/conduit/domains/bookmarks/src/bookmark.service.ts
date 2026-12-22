import type { Repository } from '@putnami/database';
import { type ArticlePage, type ArticleService, type PageQuery, pageWindow } from 'articles';
import { atomically, type UserService } from 'identity';
import type { BookmarksTable } from './bookmarks.table';

export interface Bookmark {
  slug: string;
  createdAt: string;
}

/** A user's private reading list. */
export class BookmarkService {
  constructor(
    private readonly users: UserService,
    private readonly articles: ArticleService,
    private readonly bookmarks: Repository<typeof BookmarksTable>,
  ) {
    articles.onDelete((articleId) => this.dropArticle(articleId));
    users.onDelete((userId) => this.dropUser(userId));
  }

  /** Bookmarks an article; bookmarking twice keeps the first bookmark. 404 when the article is unknown. */
  async add(userId: string, slug: string): Promise<Bookmark> {
    return atomically(async () => {
      await this.users.holdSignedIn(userId);
      const article = await this.articles.lockedRef(slug);
      const existing = await this.bookmarks.get({ userId, articleId: article.id });
      const row =
        existing ?? (await this.bookmarks.save({ userId, articleId: article.id, createdAt: new Date().toISOString() }));
      return { slug, createdAt: new Date(row.createdAt).toISOString() };
    });
  }

  /** Removes a bookmark, also when there is none. 404 when the article is unknown. */
  async remove(userId: string, slug: string): Promise<void> {
    const article = await this.articles.ref(slug);
    await this.bookmarks.delete({ userId, articleId: article.id });
  }

  async isBookmarked(userId: string, slug: string): Promise<boolean> {
    const article = await this.articles.ref(slug);
    return this.bookmarks.exists({ userId, articleId: article.id });
  }

  /** The user's bookmarked articles, newest bookmark first, without those of blocked authors. */
  async list(userId: string, query: PageQuery, viewerId?: string): Promise<ArticlePage> {
    const { limit, offset } = pageWindow(query);
    const all = await this.bookmarks.find({ userId }, { orderBy: 'createdAt DESC' });
    const viewer = viewerId ?? userId;
    const ids = await this.articles.unblockedIds(
      all.map((row) => row.articleId),
      viewer,
    );
    return {
      articles: await this.articles.itemsByIds(ids.slice(offset, offset + limit), viewer),
      articlesCount: ids.length,
    };
  }

  /** Every bookmark of the user, the oldest first, those of blocked authors included. */
  async exportOf(userId: string): Promise<Bookmark[]> {
    // A repository lists 1000 rows at most: an export has them all.
    const conn = await this.bookmarks.conn('read');
    const rows = await conn<{ articleId: string; createdAt: string }[]>`
      SELECT article_id, created_at FROM bookmarks WHERE user_id = ${userId} ORDER BY created_at, article_id
    `;
    const slugs = await this.articles.slugsOf(rows.map((row) => row.articleId));
    return rows.flatMap((row) => {
      const slug = slugs.get(row.articleId);
      return slug ? [{ slug, createdAt: new Date(row.createdAt).toISOString() }] : [];
    });
  }

  private async dropUser(userId: string): Promise<void> {
    await this.bookmarks.sql`DELETE FROM bookmarks WHERE user_id = ${userId}`;
  }

  private async dropArticle(articleId: string): Promise<void> {
    const conn = await this.bookmarks.conn();
    await conn`DELETE FROM bookmarks WHERE article_id = ${articleId}`;
  }
}
