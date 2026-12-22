import { loader } from '@putnami/web';
import { ArticleService } from '../../../articles';
import { BookmarkService } from '../../../bookmarks';
import { CommentService } from '../../../comments';
import { viewerId } from '../../../http/request';
import { UserService } from '../../../identity';
import type { ArticlePageData } from '../../../web/article';
import { renderMarkdown } from '../../../web/markdown';

export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService, comments: CommentService, users: UserService, bookmarks: BookmarkService })
  .handle(async ({ articles, comments, users, bookmarks }, ctx): Promise<ArticlePageData> => {
    const id = viewerId(ctx);
    const me = id ? await users.byId(id) : undefined;
    const viewer = me ? { username: me.username, email: me.email, bio: me.bio, image: me.image } : null;
    try {
      const article = await articles.get(ctx.params.slug, id);
      return {
        article: { ...article, bodyHtml: renderMarkdown(article.body) },
        comments: await comments.list(ctx.params.slug, id),
        viewer,
        bookmarked: id ? await bookmarks.isBookmarked(id, ctx.params.slug) : false,
      };
    } catch {
      return { article: null, comments: [], viewer, bookmarked: false };
    }
  });
