import { endpoint } from '@putnami/application';
import { bodyPart, signedInId } from '../../http/request';
import { UserService } from '../../identity';

export default endpoint()
  .secure()
  .csrfExempt()
  .inject({ users: UserService })
  .handle(async (ctx) => ({ user: await ctx.deps.users.update(signedInId(ctx), await bodyPart(ctx, 'user')) }));
