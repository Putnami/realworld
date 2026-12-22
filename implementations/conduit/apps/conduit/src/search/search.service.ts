import type { ArticlePage, ArticleService } from '../articles';
import type { CommentService } from '../comments';
import { conduitError, type UserService } from '../identity';
import type { Paging } from '../lib/paging';

/** The orders of the results: the newest first, or the most favorited and commented first. */
export type SearchSort = 'recent' | 'popular';

export interface SearchQuery extends Paging {
  q?: string;
  sort?: string;
}

export function isSearchSort(value: unknown): value is SearchSort {
  return value === 'recent' || value === 'popular';
}

/** The distinct words of a text. */
function wordsOf(text: string): string[] {
  return [...new Set(text.split(/\s+/).filter((word) => word !== ''))];
}

/** Searches the articles by title, body and author. */
export class SearchService {
  constructor(
    private readonly articles: ArticleService,
    private readonly comments: CommentService,
    private readonly users: UserService,
  ) {}

  /** The articles that match each word of `q`, every article without a word; 422 for an unknown sort. */
  async search(query: SearchQuery, viewerId?: string): Promise<ArticlePage> {
    const { q = '', sort = 'recent', limit, offset } = query;
    if (!isSearchSort(sort)) throw conduitError(422, 'sort', 'is invalid');
    // PostgreSQL stores no NUL character and refuses one in a parameter: no article has it.
    if (q.includes('\0')) return { articles: [], articlesCount: 0 };
    const words = wordsOf(q);
    const [authors, popularity] = await Promise.all([
      this.users.matchingUsernames(words),
      sort === 'popular' ? this.comments.countsByArticle() : undefined,
    ]);
    return this.articles.search({ words, authors, popularity, limit, offset }, viewerId);
  }
}
