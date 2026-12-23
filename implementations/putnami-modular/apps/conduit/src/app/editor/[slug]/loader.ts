import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import { orNotFound } from '../../../server/forms';
import { userIdOf } from '../../../server/request';

export default loader()
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const userId = userIdOf(ctx);
    if (!userId) throw redirect('/login', 302);
    const article = await orNotFound(articles.get(ctx.params['slug'] as string, userId));
    return {
      article: { title: article.title, description: article.description, body: article.body, tagList: article.tagList },
    };
  });
