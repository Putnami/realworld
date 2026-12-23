/** A page of a list: RealWorld's `limit` and `offset`, bounded. */
export interface PageRequest {
  limit: number;
  offset: number;
}

export function pageOf(limit?: number | null, offset?: number | null): PageRequest {
  const l = Number.isFinite(limit) && (limit as number) > 0 ? Math.min(Math.floor(limit as number), 100) : 20;
  const o = Number.isFinite(offset) && (offset as number) > 0 ? Math.floor(offset as number) : 0;
  return { limit: l, offset: o };
}
