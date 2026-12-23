import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { ArticleService } from 'articles';
import { backTo, toLogin } from './forms';
import { userIdOf } from './request';

/** The action of every page that lists articles: favorite or unfavorite one, then come back. */
export const listAction = () =>
  action()
    .inject({ articles: ArticleService })
    .handle(async ({ articles }, ctx) => {
      const userId = userIdOf(ctx);
      if (!userId) return toLogin();
      const { intent, slug } = (await ctx.body<{ intent?: string; slug?: string }>()) ?? {};
      if (slug && intent === 'favorite') await articles.favorite(userId, slug);
      if (slug && intent === 'unfavorite') await articles.unfavorite(userId, slug);
      return redirect(backTo(ctx.req as unknown as Request), 303);
    });
