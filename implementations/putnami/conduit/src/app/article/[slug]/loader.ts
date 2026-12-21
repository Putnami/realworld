import { loader } from '@putnami/web';
import { ArticleService } from '../../../articles/articles.service';
import { renderMarkdown } from '../../../articles/markdown';
import { viewerId } from '../../../auth/viewer';
import { CommentService } from '../../../comments/comments.service';
import { orNotFound } from '../../../lib/page-errors';
import type { Article, Comment, Viewer } from '../../../ui/types';
import { UserService } from '../../../users/users.service';

export interface ArticleData {
  article: Article;
  bodyHtml: string;
  comments: Comment[];
  viewer: Viewer | null;
}

/** An article, its body rendered from markdown, and its comments. */
export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService, comments: CommentService, users: UserService })
  .handle(async ({ articles, comments, users }, ctx): Promise<ArticleData> => {
    const id = viewerId(ctx);
    const article = await orNotFound(() => articles.get(ctx.params.slug, id));
    const [list, user] = await Promise.all([comments.list(article.slug, id), id ? users.get(id) : undefined]);
    return {
      article,
      bodyHtml: renderMarkdown(article.body ?? ''),
      comments: list,
      viewer: user ? { username: user.username, image: user.image } : null,
    };
  });
