import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { ArticleService } from 'articles';
import { requireViewerOrLogin } from './session';

/**
 * The favorite button of an article preview posts here, on the page that shows
 * the list, which then renders again with the new count.
 */
export const previewAction = () =>
  action()
    .inject({ articles: ArticleService })
    .handle(async ({ articles }, ctx) => {
      const userId = requireViewerOrLogin(ctx);
      const form = (await ctx.body<{ intent?: string; slug?: string }>()) ?? {};
      if (form.slug && form.intent === 'favorite') await articles.favorite(userId, form.slug);
      if (form.slug && form.intent === 'unfavorite') await articles.unfavorite(userId, form.slug);
      return redirect(new URL(ctx.req.url).pathname + new URL(ctx.req.url).search, 303);
    });
