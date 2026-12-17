import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { currentUserId } from '../../server/auth';

export default loader((ctx) => {
  if (!currentUserId(ctx)) redirect('/login', 303);
  return { draft: { title: '', description: '', body: '', tagList: [] } };
});
