import { action } from '@putnami/web';
import { IdentityService } from 'identity';
import { failed } from '../../server/forms';
import { signedIn } from '../../server/session';

export default action()
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx) => {
    const {
      username = '',
      email = '',
      password = '',
    } = (await ctx.body<{ username?: string; email?: string; password?: string }>()) ?? {};
    try {
      const user = await identity.register({ username, email, password });
      return signedIn(user.token);
    } catch (error) {
      return failed(error, { username, email });
    }
  });
