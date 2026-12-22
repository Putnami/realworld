import type { ArticlePage, ArticleService } from 'articles';
import type { CommentService } from 'comments';
import { conduitError } from 'identity';

export interface SearchQuery {
  /** Words separated by spaces; every article matches a missing or blank text. */
  q?: string;
  /** `recent`, the default, or `popular`; 422 for anything else. */
  sort?: string;
  limit?: number;
  offset?: number;
}

/** Searches the articles, the newest or the most popular first. */
export class SearchService {
  constructor(
    private readonly articles: ArticleService,
    private readonly comments: CommentService,
  ) {}

  async search({ q = '', sort = 'recent', limit, offset }: SearchQuery, viewerId?: string): Promise<ArticlePage> {
    if (sort !== 'recent' && sort !== 'popular') throw conduitError(422, 'sort', 'is invalid');
    // PostgreSQL stores no NUL character, and refuses one in a parameter: no article holds it.
    if (q.includes('\0')) return { articles: [], articlesCount: 0 };
    const words = q.split(/\s+/).filter((word) => word !== '');
    const popularity = sort === 'popular' ? await this.comments.countsByArticle() : undefined;
    return this.articles.search({ words, popularity, limit, offset }, viewerId);
  }
}
