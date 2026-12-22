import { endpoint } from '@putnami/application';
import { AccountService } from '../../../account';
import { signedInId } from '../../../http/request';

export default endpoint()
  .secure()
  .inject({ account: AccountService })
  .handle(async (ctx) => ({ export: await ctx.deps.account.exportOf(signedInId(ctx)) }));
