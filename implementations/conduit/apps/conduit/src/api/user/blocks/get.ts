import { endpoint } from '@putnami/application';
import { ProfileService } from 'profiles';
import { signedInId } from '../../../http/request';

export default endpoint()
  .secure()
  .inject({ profiles: ProfileService })
  .handle(async (ctx) => ctx.deps.profiles.blockList(signedInId(ctx)));
