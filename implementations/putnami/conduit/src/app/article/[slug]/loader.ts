import { loader } from '@putnami/web';
import type { Article, Comment } from '../../../lib/types';
import { ConduitService } from '../../../server/conduit';
import { viewerIdOf } from '../../../server/http';
import { renderMarkdown } from '../../../server/markdown';
import { orNotFound } from '../../../server/web';

export interface ArticlePageData {
  article: Article;
  html: string;
  comments: Comment[];
}

export default loader()
  .params({ slug: String })
  .inject({ conduit: ConduitService })
  .handle(async ({ conduit }, ctx): Promise<ArticlePageData> => {
    const viewerId = viewerIdOf(ctx.user);
    const [article, comments] = await orNotFound(() =>
      Promise.all([conduit.getArticle(ctx.params.slug, viewerId), conduit.comments(ctx.params.slug, viewerId)]),
    );
    return { article, html: renderMarkdown(article.body ?? ''), comments };
  });
