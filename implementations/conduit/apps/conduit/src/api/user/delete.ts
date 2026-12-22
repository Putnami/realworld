import { endpoint } from '@putnami/application';
import { UserService } from 'identity';
import { bodyPart, signedInId } from '../../http/request';

export default endpoint()
  .secure()
  .csrfExempt()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const { password } = await bodyPart(ctx, 'user');
    await ctx.deps.users.delete(signedInId(ctx), password);
  });
