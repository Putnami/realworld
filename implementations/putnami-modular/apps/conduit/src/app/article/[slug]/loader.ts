import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import { CommentService } from 'comments';
import { renderMarkdown } from '../../../lib/markdown';
import { orNotFound } from '../../../server/forms';
import { userIdOf } from '../../../server/request';

export default loader()
  .inject({ articles: ArticleService, comments: CommentService })
  .handle(async ({ articles, comments }, ctx) => {
    const slug = ctx.params['slug'] as string;
    const viewerId = userIdOf(ctx);
    const [article, list] = await orNotFound(
      Promise.all([articles.get(slug, viewerId), comments.list(slug, viewerId)]),
    );
    return { article, html: renderMarkdown(article.body), comments: list };
  });
