import { action } from '@putnami/web';
import { profileAction } from '../../../../server/profile';

export default action((ctx) => profileAction(ctx));
