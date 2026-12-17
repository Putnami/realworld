import { loader } from '@putnami/web';
import { viewer } from '../server/web';

/** The signed-in user, for the navigation bar of every page. */
export default loader(async (ctx) => {
  const user = await viewer(ctx);
  return {
    path: new URL(ctx.req.url).pathname,
    user: user ? { username: user.username, email: user.email, bio: user.bio, image: user.image } : null,
  };
});
