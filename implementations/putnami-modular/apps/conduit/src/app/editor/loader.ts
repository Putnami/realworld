import { loader } from '@putnami/web';
import { requireViewerOrLogin } from '../../server/session';

export default loader((ctx) => {
  requireViewerOrLogin(ctx);
  return {};
});
