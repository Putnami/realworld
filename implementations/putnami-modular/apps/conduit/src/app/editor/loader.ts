import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';

export default loader((ctx) => {
  if (!ctx.user?.sub) throw redirect('/login');
  return { values: { title: '', description: '', body: '', tagList: [] as string[] } };
});
