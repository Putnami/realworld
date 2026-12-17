import { Optional, redirect } from '@putnami/application';
import { type ArticlePage, ArticleService } from 'articles';
import { IdentityService } from 'identity';
import { loader } from '@putnami/web';
import { listItem } from './present';
import { Session } from './session';
import { type CurrentUser, PAGE_SIZE, pageNumber } from './view';
import { currentUser } from './web';

export interface FeedData {
  user: CurrentUser | null;
  feed: 'global' | 'following' | 'tag';
  tag: string | null;
  page: number;
  articles: Omit<ArticlePage['articles'][number], 'body'>[];
  articlesCount: number;
  tags: string[];
}

function feedPage(articles: ArticleService, feed: FeedData['feed'], page: number, tag: string | null, userId?: string) {
  const window = { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE };
  return feed === 'following' && userId
    ? articles.feed(userId, window)
    : articles.list({ ...window, tag: tag ?? undefined }, userId);
}

/** The loader of the home page and of a tag's page: the feed, its page and the popular tags. */
export const feedLoader = (byTag: boolean) =>
  loader()
    .params({ tag: Optional(String) })
    .query({ feed: Optional(String), page: Optional(String) })
    .inject({ session: Session, identity: IdentityService, articles: ArticleService })
    .handle(async ({ session, identity, articles }, ctx): Promise<FeedData> => {
      const query = ctx.queryParams();
      const user = await currentUser(session, identity);
      const userId = user ? session.userId() : undefined;
      const tag = byTag ? (ctx.params.tag ?? '') : null;
      const feed = tag !== null ? 'tag' : query.feed === 'following' ? 'following' : 'global';
      if (feed === 'following' && !userId) redirect('/login', 302);

      const page = pageNumber(query.page);
      const result = await feedPage(articles, feed, page, tag, userId);
      return {
        user,
        feed,
        tag,
        page,
        articles: result.articles.map(listItem),
        articlesCount: result.articlesCount,
        tags: await articles.tags(),
      };
    });
