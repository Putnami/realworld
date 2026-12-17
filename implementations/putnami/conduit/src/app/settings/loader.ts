import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { viewer } from '../../server/web';

export default loader(async (ctx) => {
  const user = await viewer(ctx);
  if (!user) redirect('/login', 303);
  return { username: user.username, email: user.email, bio: user.bio ?? '', image: user.image ?? '' };
});
