import type { Repository } from '@putnami/database';
import type { ArticlePage, ArticleService } from '../articles';
import type { UserService } from '../identity';
import { type Paging, pagingOf } from '../lib/paging';
import { inTransaction } from '../lib/transaction';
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
    const article = await this.articles.ref(slug);
    const createdAt = await inTransaction(async () => {
      await this.users.hold(userId);
      await this.articles.hold(article.id);
      const conn = await this.bookmarks.conn();
      // The clock of the database counts microseconds: it orders the bookmarks of one millisecond.
      await conn`
        INSERT INTO bookmarks (user_id, article_id, created_at) VALUES (${userId}, ${article.id}, clock_timestamp())
        ON CONFLICT DO NOTHING
      `;
      const row = await this.bookmarks.get({ userId, articleId: article.id });
      return row?.createdAt ?? new Date().toISOString();
    });
    return { slug, createdAt: new Date(createdAt).toISOString() };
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

  /** The user's bookmarked articles, newest bookmark first, as list items; without the authors the viewer blocked. */
  async list(userId: string, query: Paging, viewerId = userId): Promise<ArticlePage> {
    const { limit, offset } = pagingOf(query);
    const all = await this.bookmarks.find({ userId }, { orderBy: 'createdAt DESC' });
    const listed = await this.articles.listedIds(
      all.map((row) => row.articleId),
      viewerId,
    );
    const page = listed.slice(offset, offset + limit);
    return { articles: await this.articles.itemsByIds(page, viewerId), articlesCount: listed.length };
  }

  /** Every bookmark of a user, oldest first, also those of the authors they blocked. */
  async all(userId: string): Promise<Bookmark[]> {
    const conn = await this.bookmarks.conn('read');
    const rows = await conn<{ articleId: string; createdAt: string }[]>`
      SELECT article_id, created_at FROM bookmarks WHERE user_id = ${userId} ORDER BY created_at, article_id
    `;
    const slugs = await this.articles.slugsOf(rows.map((row) => row.articleId));
    return rows.flatMap((row) => {
      const slug = slugs.get(row.articleId);
      return slug === undefined ? [] : [{ slug, createdAt: new Date(row.createdAt).toISOString() }];
    });
  }

  private async dropUser(userId: string): Promise<void> {
    const conn = await this.bookmarks.conn();
    await conn`DELETE FROM bookmarks WHERE user_id = ${userId}`;
  }

  private async dropArticle(articleId: string): Promise<void> {
    const conn = await this.bookmarks.conn();
    await conn`DELETE FROM bookmarks WHERE article_id = ${articleId}`;
  }
}
