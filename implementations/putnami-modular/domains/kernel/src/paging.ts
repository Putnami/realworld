export interface PageRequest {
  limit: number;
  offset: number;
}

export interface Page<T> {
  items: T[];
  total: number;
}

/** Normalizes a limit and an offset read from a query string or a form. */
export function pageRequest(
  limit?: number | string | null,
  offset?: number | string | null,
  defaultLimit = 20,
): PageRequest {
  const l = Number(limit);
  const o = Number(offset);
  return {
    limit: Number.isFinite(l) && l > 0 ? Math.min(Math.floor(l), 1000) : defaultLimit,
    offset: Number.isFinite(o) && o > 0 ? Math.floor(o) : 0,
  };
}
