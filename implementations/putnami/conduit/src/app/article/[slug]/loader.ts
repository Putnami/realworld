import { loader } from '@putnami/web';
import { getArticle, listComments } from '../../../server/articles';
import { viewerIdOf } from '../../../server/auth';
import { ApiError } from '../../../server/errors';
import { renderMarkdown } from '../../../server/markdown';
import { currentUser } from '../../../server/web';

export default loader()
  .params({ slug: String })
  .handle(async (ctx) => {
    const viewer = await currentUser(ctx);
    try {
      const article = await getArticle(ctx.params.slug, viewerIdOf(ctx));
      return {
        article,
        html: renderMarkdown(article.body),
        comments: await listComments(ctx.params.slug, viewerIdOf(ctx)),
        viewer: viewer ? { username: viewer.username, image: viewer.image } : null,
      };
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return { article: null, viewer: null };
      throw error;
    }
  });
