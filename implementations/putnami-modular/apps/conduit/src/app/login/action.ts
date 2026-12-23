import { action } from '@putnami/web';
import { IdentityService } from 'identity';
import { failed } from '../../server/forms';
import { signedIn } from '../../server/session';

export default action()
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx) => {
    const { email = '', password = '' } = (await ctx.body<{ email?: string; password?: string }>()) ?? {};
    try {
      const user = await identity.login(email, password);
      return signedIn(user.token);
    } catch (error) {
      return failed(error, { email });
    }
  });
