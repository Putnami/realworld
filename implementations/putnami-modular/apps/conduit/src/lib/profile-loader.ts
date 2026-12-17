import { Optional } from '@putnami/application';
import { type ArticlePage, ArticleService } from 'articles';
import { IdentityService } from 'identity';
import { type Profile, ProfileService } from 'profiles';
import { loader } from '@putnami/web';
import { listItem } from './present';
import { Session } from './session';
import { type CurrentUser, PAGE_SIZE, pageNumber } from './view';
import { currentUser } from './web';

export interface ProfileData {
  user: CurrentUser | null;
  profile: Profile;
  tab: 'articles' | 'favorites';
  page: number;
  articles: Omit<ArticlePage['articles'][number], 'body'>[];
  articlesCount: number;
}

/** The loader of a profile: the user, and its articles or the articles it favorited. */
export const profileLoader = (tab: ProfileData['tab']) =>
  loader()
    .params({ username: String })
    .query({ page: Optional(String) })
    .inject({ session: Session, identity: IdentityService, profiles: ProfileService, articles: ArticleService })
    .handle(async ({ session, identity, profiles, articles }, ctx): Promise<ProfileData> => {
      const user = await currentUser(session, identity);
      const viewerId = user ? session.userId() : undefined;
      const profile = await profiles.get(ctx.params.username, viewerId);
      const page = pageNumber(ctx.queryParams().page);
      const filter = tab === 'articles' ? { author: profile.username } : { favorited: profile.username };
      const result = await articles.list({ ...filter, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }, viewerId);
      return { user, profile, tab, page, articles: result.articles.map(listItem), articlesCount: result.articlesCount };
    });
