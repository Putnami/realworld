import { type Article, ArticleService } from 'articles';
import { BookmarkService } from 'bookmarks';
import { type Comment, CommentService } from 'comments';
import { IdentityService } from 'identity';
import { loader } from '@putnami/web';
import { renderMarkdown } from '../../../lib/markdown';
import { Session } from '../../../lib/session';
import type { CurrentUser } from '../../../lib/view';
import { currentUser } from '../../../lib/web';

export interface ArticlePageData {
  user: CurrentUser | null;
  article: Article;
  bodyHtml: string;
  comments: Comment[];
  /** Whether the signed-in user bookmarked the article; `null` when signed out. */
  bookmarked: boolean | null;
}

export default loader()
  .params({ slug: String })
  .inject({
    session: Session,
    identity: IdentityService,
    articles: ArticleService,
    comments: CommentService,
    bookmarks: BookmarkService,
  })
  .handle(async ({ session, identity, articles, comments, bookmarks }, ctx): Promise<ArticlePageData> => {
    const user = await currentUser(session, identity);
    const viewerId = user ? session.userId() : undefined;
    const article = await articles.get(ctx.params.slug, viewerId);
    return {
      user,
      article,
      bodyHtml: renderMarkdown(article.body),
      comments: await comments.list(article.slug, viewerId),
      bookmarked: viewerId ? await bookmarks.isBookmarked(viewerId, article.slug) : null,
    };
  });
