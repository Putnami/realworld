import { Int, Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { ConduitService } from '../../../server/conduit';
import { loadFeed, pageNumber } from '../../../server/web';
import type { HomeData } from '../../../ui/Home';

/** The articles of one tag. */
export default loader()
  .params({ tag: String })
  .query({ page: Optional(Int) })
  .inject({ conduit: ConduitService })
  .handle(async ({ conduit }, ctx): Promise<HomeData> => {
    const tag = ctx.params.tag;
    const [feed, tags] = await Promise.all([
      loadFeed(conduit, ctx.user, { tag }, pageNumber(ctx.queryParams().page)),
      conduit.tags(),
    ]);
    return { feed, tags, tab: 'tag', tag };
  });
