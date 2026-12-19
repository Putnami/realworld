import { redirect } from '@putnami/application';
import { PAGE_SIZE } from '../ui/format';
import type { ArticlePreview, ArticleService } from './articles.service';

export interface HomeData {
  feed: 'global' | 'following' | 'tag';
  tag: string | null;
  page: number;
  articles: ArticlePreview[];
  articlesCount: number;
  tags: string[];
  signedIn: boolean;
}

export function pageNumber(value: string | undefined): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

/** The data of the home page: the global feed, the followed feed or a tag, a page of it, and the popular tags. */
export async function loadHome(
  articles: ArticleService,
  viewer: number | undefined,
  options: { feed?: string | undefined; tag?: string | undefined; page?: string | undefined },
): Promise<HomeData> {
  const page = pageNumber(options.page);
  const window = { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE };
  let feed: HomeData['feed'] = 'global';
  let result: { articles: ArticlePreview[]; articlesCount: number };
  if (options.tag !== undefined) {
    feed = 'tag';
    result = await articles.list({ ...window, tag: options.tag }, viewer);
  } else if (options.feed === 'following') {
    if (viewer === undefined) throw redirect('/login');
    feed = 'following';
    result = await articles.feed(viewer, window);
  } else {
    result = await articles.list(window, viewer);
  }
  return {
    feed,
    tag: options.tag ?? null,
    page,
    ...result,
    tags: await articles.tags(20),
    signedIn: viewer !== undefined,
  };
}
