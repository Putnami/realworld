import type { ArticleService } from '../articles/articles.service';
import { PAGE_SIZE } from '../components/ArticleList';
import type { HomeData } from '../components/HomeView';
import type { UserService } from '../users/users.service';

/** The data of the home page and of a tag page, for the viewer. */
export async function loadHome(
  articles: ArticleService,
  users: UserService,
  viewerId: string | undefined,
  options: { feed?: string | null; tag?: string; page?: number | null },
): Promise<HomeData> {
  const viewer = await users.byId(viewerId);
  const page = Math.max(options.page ?? 1, 1);
  const feed: HomeData['feed'] = options.tag ? 'tag' : options.feed === 'following' && viewer ? 'following' : 'global';
  const list = await articles.list(
    {
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
      tag: options.tag,
      feedOf: feed === 'following' ? viewer?.id : undefined,
    },
    viewer?.id,
  );
  const user = viewer
    ? { username: viewer.username, email: viewer.email, bio: viewer.bio ?? null, image: viewer.image ?? null }
    : null;
  return { ...list, tags: await articles.tags(), feed, tag: options.tag, page, user };
}
