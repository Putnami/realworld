import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { getArticle } from '../../../server/articles';
import { requireViewer } from '../../../server/web';
import { findUserById } from '../../../server/users';

export default loader()
  .params({ slug: String })
  .handle(async (ctx) => {
    const viewer = requireViewer(ctx);
    const [article, user] = await Promise.all([getArticle(ctx.params.slug, viewer), findUserById(viewer)]);
    if (article.author.username !== user?.username) throw redirect(`/article/${encodeURIComponent(article.slug)}`, 303);
    return {
      article: { title: article.title, description: article.description, body: article.body, tags: article.tagList },
    };
  });
