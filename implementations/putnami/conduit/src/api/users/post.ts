import { endpoint, json } from '@putnami/application';
import { envelope } from '../../server/http';
import { register, toAuthUser } from '../../server/users';

/** POST /api/users: register. */
export default endpoint().handle(async (ctx) => {
  const user = await register(envelope(await ctx.body(), 'user'));
  return json({ user: toAuthUser(user) }, { status: 201 });
});
