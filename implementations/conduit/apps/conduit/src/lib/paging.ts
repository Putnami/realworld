export const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/** The part of a list a request asks for. */
export interface Paging {
  limit?: number;
  offset?: number;
}

function bounded(value: number | undefined, fallback: number, max: number): number {
  if (value === undefined || !Number.isFinite(value) || value < 0) return fallback;
  return Math.min(Math.floor(value), max);
}

/** The limit and offset of a list query, with the defaults of the API and within its bounds. */
export function pagingOf(query: Paging): Required<Paging> {
  return {
    limit: bounded(query.limit, DEFAULT_LIMIT, MAX_LIMIT),
    offset: bounded(query.offset, 0, Number.MAX_SAFE_INTEGER),
  };
}
