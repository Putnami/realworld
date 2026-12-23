import { loader } from '@putnami/web';
import { ArticleService } from '../../../articles';
import { userIdOf } from '../../../auth';
import { CommentService } from '../../../comments';
import { renderMarkdown } from '../../../markdown';
import { UserService } from '../../../users';

/** An article, its body rendered from Markdown, its comments and who reads it. */
export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService, comments: CommentService, users: UserService })
  .handle(async ({ articles, comments, users }, ctx) => {
    const viewerId = userIdOf(ctx.user);
    const [article, list, viewer] = await Promise.all([
      articles.get(ctx.params.slug, viewerId),
      comments.list(ctx.params.slug, viewerId),
      viewerId ? users.get(viewerId) : undefined,
    ]);
    return {
      article,
      bodyHtml: renderMarkdown(article.body),
      comments: list,
      viewer: viewer ? { username: viewer.username, image: viewer.image ?? null } : null,
    };
  });
