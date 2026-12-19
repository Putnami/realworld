import { NotFoundException } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../articles/articles.service';
import { viewerId } from '../../../auth/current';
import { BookmarkService } from '../../../bookmarks/bookmarks.service';
import { CommentService } from '../../../comments/comments.service';
import { AppError } from '../../../lib/errors';
import { renderMarkdown } from '../../../lib/markdown';
import { UserService } from '../../../users/users.service';

export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService, comments: CommentService, users: UserService, bookmarks: BookmarkService })
  .handle(async ({ articles, comments, users, bookmarks }, ctx) => {
    const id = viewerId(ctx);
    try {
      const article = await articles.get(ctx.params.slug, id);
      const viewer = id === undefined ? null : await users.current(id);
      return {
        article,
        bodyHtml: renderMarkdown(article.body),
        comments: await comments.list(ctx.params.slug, id),
        viewer: viewer ? { username: viewer.username, image: viewer.image } : null,
        bookmarked: id === undefined ? false : await bookmarks.has(ctx.params.slug, id),
      };
    } catch (error) {
      if (error instanceof AppError && error.status === 404) throw new NotFoundException('article');
      throw error;
    }
  });
