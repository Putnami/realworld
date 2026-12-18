import { ForbiddenException } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import type { EditorValues } from '../../../components/Editor';
import { requireViewerOrLogin } from '../../../server/session';
import { notFoundOn } from '../../../server/not-found';

export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx): Promise<{ article: EditorValues }> => {
    const userId = requireViewerOrLogin(ctx);
    const article = await notFoundOn(articles.get(ctx.params.slug, userId));
    const ref = await articles.resolve(ctx.params.slug);
    if (ref.authorId !== userId) throw new ForbiddenException('Only the author edits an article');
    return {
      article: { title: article.title, description: article.description, body: article.body, tagList: article.tagList },
    };
  });
