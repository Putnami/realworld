import { loader } from '@putnami/web';
import { ArticleService } from '../../../articles/articles.service';
import { viewerOf } from '../../../auth/viewer';
import { CommentService } from '../../../comments/comments.service';
import { renderMarkdown } from '../../../lib/markdown';
import { UserService } from '../../../users/users.service';

export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService, comments: CommentService, users: UserService })
  .handle(async ({ articles, comments, users }, ctx) => {
    const viewer = await users.byId(viewerOf(ctx));
    const article = await articles.get(ctx.params.slug, viewer?.id);
    return {
      article,
      bodyHtml: renderMarkdown(article.body ?? ''),
      comments: await comments.list(ctx.params.slug, viewer?.id),
      viewer: viewer ? { username: viewer.username, image: viewer.image ?? null } : null,
    };
  });
