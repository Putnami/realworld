import { endpoint, json } from '@putnami/application';
import { createArticle } from '../../server/articles';
import { envelope, userId } from '../../server/http';

/** POST /api/articles */
export default endpoint()
  .handle(async (ctx) => {
    const article = await createArticle(userId(ctx), envelope(await ctx.body(), 'article'));
    return json({ article }, { status: 201 });
  });
