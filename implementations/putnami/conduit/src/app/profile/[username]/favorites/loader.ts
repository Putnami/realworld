import { loader } from '@putnami/web';
import { profileData } from '../../../../server/profile';

export default loader((ctx) => profileData(ctx, 'favorites'));
