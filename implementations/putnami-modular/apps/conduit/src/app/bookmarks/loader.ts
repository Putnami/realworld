import { Optional, redirect } from '@putnami/application';
import type { ArticlePage } from 'articles';
import { BookmarkService } from 'bookmarks';
import { IdentityService } from 'identity';
import { loader } from '@putnami/web';
import { listItem } from '../../lib/present';
import { Session } from '../../lib/session';
import { type CurrentUser, PAGE_SIZE, pageNumber } from '../../lib/view';
import { currentUser } from '../../lib/web';

export interface BookmarksData {
  user: CurrentUser;
  page: number;
  articles: Omit<ArticlePage['articles'][number], 'body'>[];
  articlesCount: number;
}

/** The signed-in user's bookmarks; signed out, the login page. */
export default loader()
  .query({ page: Optional(String) })
  .inject({ session: Session, identity: IdentityService, bookmarks: BookmarkService })
  .handle(async ({ session, identity, bookmarks }, ctx): Promise<BookmarksData> => {
    const user = await currentUser(session, identity);
    const userId = session.userId();
    if (!user || !userId) redirect('/login', 302);
    const page = pageNumber(ctx.queryParams().page);
    const result = await bookmarks.list(userId as string, { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
    return {
      user: user as CurrentUser,
      page,
      articles: result.articles.map(listItem),
      articlesCount: result.articlesCount,
    };
  });
