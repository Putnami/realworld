import type { ArticlePage } from '../articles';
import type { SearchSort } from '../search/sort';

export interface SearchPageData extends ArticlePage {
  q: string;
  sort: SearchSort;
  page: number;
  signedIn: boolean;
}

/** The address of a page of a search. */
export function searchHref(q: string, sort: SearchSort, page = 1): string {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  params.set('sort', sort);
  if (page > 1) params.set('page', String(page));
  return `/search?${params}`;
}
