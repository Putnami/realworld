import { loader } from '@putnami/web';
import { homeData } from '../../../server/home';

export default loader((ctx) => homeData(ctx, ctx.params['tag']));
