import { loader } from '@putnami/web';
import { loadProfile } from '../../../../server/profile';

export default loader()
  .params({ username: String })
  .handle((ctx) => loadProfile(ctx, ctx.params.username, 'favorites'));
