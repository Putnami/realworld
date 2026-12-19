import type { ArticlePage, ArticleService } from 'articles';
import { PAGE_SIZE } from '../lib/format';

export interface HomeData extends ArticlePage {
  tab: 'global' | 'following' | 'tag';
  tag: string | null;
  page: number;
  tags: string[];
  signedIn: boolean;
}

/** The data of the home page: one tab of articles and the popular tags. */
export async function loadHome(
  articles: ArticleService,
  viewerId: string | undefined,
  options: { tab: HomeData['tab']; tag?: string; page: number },
): Promise<HomeData> {
  const offset = (options.page - 1) * PAGE_SIZE;
  const [list, tags] = await Promise.all([
    options.tab === 'following' && viewerId
      ? articles.feed(viewerId, PAGE_SIZE, offset)
      : articles.list({ ...(options.tag ? { tag: options.tag } : {}), limit: PAGE_SIZE, offset }, viewerId),
    articles.allTags(),
  ]);
  return {
    ...list,
    tab: options.tab,
    tag: options.tag ?? null,
    page: options.page,
    tags,
    signedIn: viewerId !== undefined,
  };
}
