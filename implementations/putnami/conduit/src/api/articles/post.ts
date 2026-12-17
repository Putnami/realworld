import { endpoint, json } from '@putnami/application';
import { createArticle } from '../../server/conduit';
import { requireUser, wrapped } from '../../server/http';

export default endpoint().handle(async (ctx) => {
  const userId = requireUser(ctx);
  const article = await createArticle(userId, await wrapped(ctx, 'article'));
  return json({ article }, { status: 201 });
});
