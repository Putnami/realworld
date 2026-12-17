import { ArticleService } from 'articles';
import { ProfileService } from 'profiles';
import { action } from '@putnami/web';
import { Session } from './session';
import { type Fields, field, here, seeOther } from './web';

/**
 * The action of every page that lists articles or shows a profile: favorite
 * or unfavorite an article of the list, follow or unfollow the profile, then
 * back to the same page. Signed out, it goes to the login page.
 */
export const listAction = () =>
  action()
    .inject({ session: Session, articles: ArticleService, profiles: ProfileService })
    .handle(async ({ session, articles, profiles }, ctx) => {
      const userId = session.userId();
      if (!userId) return seeOther('/login');
      const fields = ((await ctx.body<Fields>()) ?? {}) as Fields;
      const intent = field(fields, 'intent');
      const slug = field(fields, 'slug');
      const username = field(fields, 'username');
      if (intent === 'favorite') await articles.favorite(userId, slug);
      else if (intent === 'unfavorite') await articles.unfavorite(userId, slug);
      else if (intent === 'follow') await profiles.follow(userId, username);
      else if (intent === 'unfollow') await profiles.unfollow(userId, username);
      return seeOther(here(ctx.req));
    });
