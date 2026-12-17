import { endpoint } from '@putnami/application';
import { updateUser } from '../../server/conduit';
import { requireUser, wrapped } from '../../server/http';

export default endpoint().handle(async (ctx) => {
  const userId = requireUser(ctx);
  return { user: await updateUser(userId, await wrapped(ctx, 'user')) };
});
