import { loader } from '@putnami/web';
import { loadHome } from '../server/home';

export default loader((ctx) => loadHome(ctx));
