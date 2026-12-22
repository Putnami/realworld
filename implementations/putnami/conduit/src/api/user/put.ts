import { endpoint } from '@putnami/application';
import { requireViewer } from '../../auth/viewer';
import { envelope, optionalString } from '../../domain/validation';
import { UserService } from '../../users/users.service';

export default endpoint()
  .secure()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const input = envelope(await ctx.body(), 'user');
    const user = await ctx.deps.users.update(requireViewer(ctx), {
      email: optionalString(input, 'email')?.trim(),
      username: optionalString(input, 'username')?.trim(),
      password: optionalString(input, 'password') ?? undefined,
      bio: optionalString(input, 'bio', { nullable: true }),
      image: optionalString(input, 'image', { nullable: true }),
    });
    return { user: ctx.deps.users.toCurrentUser(user) };
  });
