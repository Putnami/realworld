import { endpoint } from '@putnami/application';
import { viewerId } from '../../auth/viewer';
import { invalid } from '../../lib/errors';
import { nullable, optionalNonBlank, password, wrapped } from '../../lib/input';
import { UserService } from '../../users/users.service';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** PUT /api/user: updates the signed-in user; bio and image take null or "" to clear. */
export default endpoint()
  .secure()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const fields = wrapped(await ctx.body(), 'user');
    const email = optionalNonBlank(fields, 'email')?.trim();
    if (email !== undefined && !EMAIL.test(email)) throw invalid('email');
    const secret = optionalNonBlank(fields, 'password');
    const user = await ctx.deps.users.update(viewerId(ctx) ?? '', {
      username: optionalNonBlank(fields, 'username')?.trim(),
      email,
      password: secret === undefined ? undefined : password(secret),
      bio: nullable(fields, 'bio'),
      image: nullable(fields, 'image'),
    });
    return { user: ctx.deps.users.toAuthUser(user) };
  });
