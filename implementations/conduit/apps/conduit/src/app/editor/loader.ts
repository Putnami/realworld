import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { viewerId } from '../../http/request';

export default loader((ctx) => {
  if (!viewerId(ctx)) throw redirect('/login');
  return {};
});
