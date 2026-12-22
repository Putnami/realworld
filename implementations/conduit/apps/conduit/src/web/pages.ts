import type { ArticlePage } from '../articles';
import type { SearchSort } from '../search';

/** The 1-based page of a `?page=` value. */
export function pageOf(value: number | undefined): number {
  return value && value > 0 ? Math.floor(value) : 1;
}

export interface FeedData extends ArticlePage {
  page: number;
  tags: string[];
  feed: 'global' | 'following' | 'tag';
  tag: string | null;
  signedIn: boolean;
}

export interface SearchPageData extends ArticlePage {
  q: string;
  sort: SearchSort;
  page: number;
  signedIn: boolean;
}
