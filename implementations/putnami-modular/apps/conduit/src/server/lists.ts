import type { ArticleService, ArticleSummary } from 'articles';
import { type Page, pageRequest } from 'kernel';
import { type ArticleListData, PAGE_SIZE } from '../lib/types';

/** The page number of a `?page=` value: 1 when missing or malformed. */
export function pageNumber(value: string | undefined): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export function paging(page: number) {
  return pageRequest(PAGE_SIZE, (page - 1) * PAGE_SIZE, PAGE_SIZE);
}

export function listData(result: Page<ArticleSummary>, page: number): ArticleListData {
  return { articles: result.items, articlesCount: result.total, page, pageSize: PAGE_SIZE };
}

export type Articles = ArticleService;
