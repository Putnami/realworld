import { PAGE_SIZE } from '../components/ui';

/** The 1-based page number of a `?page=` value. */
export const pageOf = (value: string | null): number => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 1;
};

export const window = (page: number) => ({ limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
