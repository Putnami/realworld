import { Int, Optional } from '@putnami/application';

/** The paging of the article lists: `limit` (default 20) and `offset` (default 0). */
export const paging = { limit: Optional(Int), offset: Optional(Int) };

export const pageOf = (query: { limit?: number | null; offset?: number | null }) => ({
  limit: Math.min(Math.max(query.limit ?? 20, 1), 100),
  offset: Math.max(query.offset ?? 0, 0),
});
