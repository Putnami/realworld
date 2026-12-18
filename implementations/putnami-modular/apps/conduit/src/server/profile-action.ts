import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { ArticleService } from 'articles';
import { ProfileService } from 'profiles';
import { requireViewerOrLogin } from './session';

/** The follow button and the favorite buttons of a profile page post here. */
export const profileAction = () =>
  action()
    .inject({ articles: ArticleService, profiles: ProfileService })
    .handle(async ({ articles, profiles }, ctx) => {
      const userId = requireViewerOrLogin(ctx);
      const form = (await ctx.body<{ intent?: string; slug?: string; username?: string }>()) ?? {};
      if (form.intent === 'follow' && form.username) await profiles.follow(userId, form.username);
      if (form.intent === 'unfollow' && form.username) await profiles.unfollow(userId, form.username);
      if (form.intent === 'favorite' && form.slug) await articles.favorite(userId, form.slug);
      if (form.intent === 'unfavorite' && form.slug) await articles.unfavorite(userId, form.slug);
      const url = new URL(ctx.req.url);
      return redirect(url.pathname + url.search, 303);
    });
