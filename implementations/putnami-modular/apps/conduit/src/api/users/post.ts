import { endpoint, json } from '@putnami/application';
import { UserService } from 'identity';
import { bodyPart } from '../../http/request';

export default endpoint()
  .csrfExempt()
  .inject({ users: UserService })
  .handle(async (ctx) => json({ user: await ctx.deps.users.register(await bodyPart(ctx, 'user')) }, { status: 201 }));
