import { redirect } from '@putnami/application';
import type { ArticleList, ArticleService } from 'articles';
import { pageOf } from 'kernel';
import { PAGE_SIZE } from '../lib/format';
import { intOf, queryOf, userIdOf } from './request';

export interface HomeData extends ArticleList {
  tab: 'global' | 'following' | 'tag';
  tag: string | null;
  page: number;
  tags: string[];
  signedIn: boolean;
}

/** The data of the home page: the global feed, the user's feed or a tag, a page of it, and the tags. */
export async function homeData(
  articles: ArticleService,
  ctx: { req: Request; user?: unknown },
  tag: string | null,
): Promise<HomeData> {
  const q = queryOf(ctx);
  const userId = userIdOf(ctx);
  const following = !tag && q.get('feed') === 'following';
  if (following && !userId) throw redirect('/login', 302);
  const page = Math.max(1, Math.floor(intOf(q.get('page')) ?? 1));
  const request = pageOf(PAGE_SIZE, (page - 1) * PAGE_SIZE);
  const [list, tags] = await Promise.all([
    following ? articles.feed(userId as string, request) : articles.list({ tag }, request, userId),
    articles.allTags(),
  ]);
  return { ...list, tab: tag ? 'tag' : following ? 'following' : 'global', tag, page, tags, signedIn: !!userId };
}
