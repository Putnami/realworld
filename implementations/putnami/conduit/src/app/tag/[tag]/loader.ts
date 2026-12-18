import { loader } from '@putnami/web';
import { loadHome } from '../../../server/home';

export default loader()
  .params({ tag: String })
  .handle((ctx) => loadHome(ctx, ctx.params.tag));
