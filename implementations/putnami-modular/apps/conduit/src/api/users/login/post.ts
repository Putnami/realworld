import { endpoint } from '@putnami/application';
import { UserService } from 'identity';
import { bodyPart } from '../../../http/request';

export default endpoint()
  .csrfExempt()
  .inject({ users: UserService })
  .handle(async (ctx) => ({ user: await ctx.deps.users.login(await bodyPart(ctx, 'user')) }));
