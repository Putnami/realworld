import type { ArticlePage, ArticleService } from '../articles';
import type { CommentService } from '../comments';
import { conduitError, type UserService } from '../identity';
import { isSearchSort } from './sort';

export interface SearchQuery {
  /** The text to look for; blank, every article matches. */
  q?: string;
  /** `recent`, the default, or `popular`. */
  sort?: string;
  limit?: number;
  offset?: number;
}

/** The distinct words of a text. */
function wordsOf(text: string): string[] {
  return [...new Set(text.split(/\s+/).filter((word) => word !== ''))];
}

/** Finds articles by their text and their author, across the domains that know them. */
export class SearchService {
  constructor(
    private readonly users: UserService,
    private readonly articles: ArticleService,
    private readonly comments: CommentService,
  ) {}

  /** The articles that match every word of the text; 422 when the order is unknown. */
  async search(query: SearchQuery, viewerId?: string): Promise<ArticlePage> {
    const { q = '', sort = 'recent', limit, offset } = query;
    if (!isSearchSort(sort)) throw conduitError(422, 'sort', 'is invalid');
    // PostgreSQL text holds no NUL character, and refuses one in a parameter.
    if (q.includes('\0')) return { articles: [], articlesCount: 0 };
    const words = wordsOf(q);
    const [authors, points] = await Promise.all([
      this.users.matching(words),
      sort === 'popular' ? this.comments.countsByArticle() : undefined,
    ]);
    const authorMatches = authors.map(({ id, word }) => ({ authorId: id, word }));
    return this.articles.search({ words, authorMatches, points, limit, offset }, viewerId);
  }
}
