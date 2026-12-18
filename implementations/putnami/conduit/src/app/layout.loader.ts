import { loader } from '@putnami/web';
import { currentUser } from '../server/web';

/** The signed-in user every page's header shows. */
export default loader(async (ctx) => {
  const user = await currentUser(ctx);
  return { user: user ? { username: user.username, email: user.email, bio: user.bio, image: user.image } : null };
});
