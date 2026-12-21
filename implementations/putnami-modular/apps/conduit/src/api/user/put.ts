import { endpoint } from '@putnami/application';
import { UserService } from 'identity';
import { bodyPart, signedInId } from '../../http/request';

export default endpoint()
  .secure()
  .csrfExempt()
  .inject({ users: UserService })
  .handle(async (ctx) => ({ user: await ctx.deps.users.update(signedInId(ctx), await bodyPart(ctx, 'user')) }));
