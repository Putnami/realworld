import { endpoint } from '@putnami/application';
import { envelope } from '../../../server/http';
import { login, toAuthUser } from '../../../server/users';

/** POST /api/users/login: sign in. */
export default endpoint().handle(async (ctx) => ({
  user: toAuthUser(await login(envelope(await ctx.body(), 'user'))),
}));
