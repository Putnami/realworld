/** The orders of a search. The pages import this file: no server code here. */
export const SEARCH_SORTS = ['recent', 'popular'] as const;

export type SearchSort = (typeof SEARCH_SORTS)[number];

export function isSearchSort(value: string): value is SearchSort {
  return (SEARCH_SORTS as readonly string[]).includes(value);
}
