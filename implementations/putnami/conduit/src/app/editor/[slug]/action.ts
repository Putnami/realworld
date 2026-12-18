import { action } from '@putnami/web';
import { publish } from '../../../server/editor';

export default action()
  .params({ slug: String })
  .handle((ctx) => publish(ctx, ctx.params.slug));
