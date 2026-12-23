import { Int, Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../../articles';
import { userIdOf } from '../../../../auth';
import { PAGE_SIZE } from '../../../../ui';
import { UserService } from '../../../../users';

/** A profile and the articles its user favorited. */
export default loader()
  .params({ username: String })
  .query({ page: Optional(Int) })
  .inject({ articles: ArticleService, users: UserService })
  .handle(async ({ articles, users }, ctx) => {
    const viewerId = userIdOf(ctx.user);
    const page = Math.max(ctx.queryParams().page ?? 1, 1);
    const profile = await users.profile(ctx.params.username, viewerId);
    const filters = { favorited: profile.username, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE };
    const [list, viewer] = await Promise.all([
      articles.list(filters, viewerId),
      viewerId ? users.get(viewerId) : undefined,
    ]);
    return { profile, ...list, page, tab: 'favorites', viewer: viewer?.username ?? null };
  });
