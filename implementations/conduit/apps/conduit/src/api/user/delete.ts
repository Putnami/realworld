import { endpoint } from '@putnami/application';
import { bodyPart, signedInId } from '../../http/request';
import { UserService } from '../../identity';

export default endpoint()
  .secure()
  .csrfExempt()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const { password } = await bodyPart(ctx, 'user');
    await ctx.deps.users.delete(signedInId(ctx), password);
  });
