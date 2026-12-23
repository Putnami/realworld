import { action } from '@putnami/web';
import { ArticleService } from 'articles';
import { editorInput, toArticle } from '../../../server/editor';
import { failed, toLogin } from '../../../server/forms';
import { userIdOf } from '../../../server/request';

export default action()
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const userId = userIdOf(ctx);
    if (!userId) return toLogin();
    const { input, values } = editorInput(await ctx.body());
    try {
      return toArticle((await articles.update(userId, ctx.params['slug'] as string, input)).slug);
    } catch (error) {
      return failed(error, values);
    }
  });
