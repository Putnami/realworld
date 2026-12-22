import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import { BookmarkService } from 'bookmarks';
import { CommentService } from 'comments';
import { IdentityService } from 'identity';
import { renderMarkdown } from '../../../lib/markdown';

export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService, bookmarks: BookmarkService, comments: CommentService, identity: IdentityService })
  .handle(async ({ articles, bookmarks, comments, identity }, ctx) => {
    const viewer = ctx.user?.sub;
    const article = await articles.get(ctx.params.slug, viewer);
    const me = viewer ? await identity.current(viewer) : undefined;
    return {
      article: { ...article, body: undefined, bodyHtml: renderMarkdown(article.body) },
      comments: await comments.list(ctx.params.slug, viewer),
      me: me ? { username: me.username, image: me.image } : null,
      bookmarked: viewer ? await bookmarks.isBookmarked(viewer, ctx.params.slug) : false,
    };
  });
