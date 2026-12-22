import { redirect } from '@putnami/application';
import { action, invalid } from '@putnami/web';
import { ArticleService } from '../../articles';
import { viewerId } from '../../http/request';
import type { FormFailure } from '../../lib/view';
import { articleInputOf } from '../../web/editor';
import { errorLines } from '../../web/session';

export default action()
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const id = viewerId(ctx);
    if (!id) return redirect('/login', 303);
    const form = (await ctx.body<Record<string, string>>()) ?? {};
    try {
      const article = await articles.create(id, articleInputOf(form));
      return redirect(`/article/${article.slug}`, 303);
    } catch (error) {
      return invalid<FormFailure>({ errors: errorLines(error) });
    }
  });
