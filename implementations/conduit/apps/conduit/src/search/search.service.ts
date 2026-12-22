import type { ArticlePage, ArticleService } from '../articles';
import type { CommentService } from '../comments';
import { conduitError, type UserService } from '../identity';

export interface SearchQuery {
  q?: string;
  sort?: string;
  limit?: number;
  offset?: number;
}

const DEFAULT_LIMIT = 20;

function bounded(value: number | undefined, fallback: number, max: number): number {
  if (value === undefined || !Number.isFinite(value) || value < 0) return fallback;
  return Math.min(Math.floor(value), max);
}

/** Finds articles by the words of their title, their body and their author's name. */
export class SearchService {
  constructor(
    private readonly users: UserService,
    private readonly articles: ArticleService,
    private readonly comments: CommentService,
  ) {}

  /** The articles that match every word, the newest or the most popular first. */
  async articlesMatching(query: SearchQuery, viewerId?: string): Promise<ArticlePage> {
    const sort = query.sort ?? 'recent';
    if (sort !== 'recent' && sort !== 'popular') throw conduitError(422, 'sort', 'is invalid');
    const limit = bounded(query.limit, DEFAULT_LIMIT, 100);
    const offset = bounded(query.offset, 0, Number.MAX_SAFE_INTEGER);
    const words = (query.q ?? '').split(/\s+/).filter(Boolean);
    const terms = await Promise.all(
      words.map(async (word) => ({ word, authorIds: await this.users.idsNamedLike(word) })),
    );
    const matches = await this.articles.matching(terms, viewerId);
    if (sort === 'popular') {
      const comments = await this.comments.countsOf(matches.map((match) => match.id));
      const score = (match: { id: string; favorites: number }) => match.favorites + (comments.get(match.id) ?? 0);
      matches.sort((a, b) => score(b) - score(a));
    }
    const page = matches.slice(offset, offset + limit).map((match) => match.id);
    return { articles: await this.articles.itemsByIds(page, viewerId), articlesCount: matches.length };
  }
}
