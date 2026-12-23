import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { userIdOf } from '../../auth';

/** A new article: visitors go to the login page. */
export default loader((ctx) => {
  if (!userIdOf(ctx.user)) return redirect('/login', 303);
  return { values: { title: '', description: '', body: '', tagList: [] } };
});
