import { endpoint } from '@putnami/application';
import { currentUser } from '../../server/conduit';
import { unauthorized } from '../../server/errors';
import { requireUser } from '../../server/http';

export default endpoint().handle(async (ctx) => {
  const user = await currentUser(requireUser(ctx));
  if (!user) throw unauthorized();
  return { user };
});
