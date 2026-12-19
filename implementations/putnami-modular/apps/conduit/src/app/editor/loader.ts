import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';

/** The new-article editor is for signed-in users. */
export default loader((ctx) => (ctx.user?.sub ? {} : redirect('/login', 302)));
