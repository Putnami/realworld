import { endpoint } from '@putnami/application';
import { AccountService } from '../../account';
import { bodyPart, signedInId } from '../../http/request';

export default endpoint()
  .secure()
  .csrfExempt()
  .inject({ account: AccountService })
  .handle(async (ctx) => {
    const { password } = await bodyPart(ctx, 'user');
    await ctx.deps.account.delete(signedInId(ctx), password);
  });
