import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { viewerId } from '../../auth/current';

export default loader(async (ctx) => {
  if (viewerId(ctx) === undefined) throw redirect('/login');
  return { title: '', description: '', body: '', tagList: [] as string[] };
});
