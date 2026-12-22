import { endpoint } from '@putnami/application';
import { bodyPart } from '../../../http/request';
import { UserService } from '../../../identity';

export default endpoint()
  .csrfExempt()
  .inject({ users: UserService })
  .handle(async (ctx) => ({ user: await ctx.deps.users.login(await bodyPart(ctx, 'user')) }));
