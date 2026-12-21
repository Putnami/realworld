import { loader } from '@putnami/web';
import { requireViewer } from '../../auth/session';

/** A new article: only a signed-in user writes one. */
export default loader((ctx) => {
  requireViewer(ctx);
  return {};
});
