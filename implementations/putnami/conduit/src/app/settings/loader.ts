import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { currentUser } from '../../server/web';

export default loader(async (ctx) => {
  const user = await currentUser(ctx);
  if (!user) throw redirect('/login', 303);
  return { user: { username: user.username, email: user.email, bio: user.bio ?? '', image: user.image ?? '' } };
});
