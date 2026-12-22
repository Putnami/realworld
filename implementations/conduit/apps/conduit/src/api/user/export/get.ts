import { endpoint, UnauthorizedException } from '@putnami/application';
import { AccountService } from '../../../account';
import { signedInId } from '../../../http/request';

export default endpoint()
  .secure()
  .inject({ account: AccountService })
  .handle(async (ctx) => {
    const data = await ctx.deps.account.export(signedInId(ctx));
    if (!data) throw new UnauthorizedException();
    return { export: data };
  });
