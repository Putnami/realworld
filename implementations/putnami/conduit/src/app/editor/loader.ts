import { loader } from '@putnami/web';
import { requireViewer } from '../../server/web';

export default loader((ctx) => {
  requireViewer(ctx);
  return { article: { title: '', description: '', body: '', tags: [] } };
});
