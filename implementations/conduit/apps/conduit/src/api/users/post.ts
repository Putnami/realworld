import { endpoint, json } from '@putnami/application';
import { bodyPart } from '../../http/request';
import { UserService } from '../../identity';

export default endpoint()
  .csrfExempt()
  .inject({ users: UserService })
  .handle(async (ctx) => json({ user: await ctx.deps.users.register(await bodyPart(ctx, 'user')) }, { status: 201 }));
