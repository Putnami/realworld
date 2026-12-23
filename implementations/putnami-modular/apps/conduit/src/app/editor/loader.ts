import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { userIdOf } from '../../server/request';

export default loader((ctx) => {
  if (!userIdOf(ctx)) throw redirect('/login', 302);
  return { article: { title: '', description: '', body: '', tagList: [] as string[] } };
});
