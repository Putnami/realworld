import { Optional, redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { formAction, redirectWithSession } from '../../auth/session';
import { viewerOf } from '../../auth/viewer';
import { UserService } from '../../users/users.service';

export default action()
  .body({
    intent: Optional(String),
    image: Optional(String),
    username: Optional(String),
    bio: Optional(String),
    email: Optional(String),
    password: Optional(String),
  })
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const form = (await ctx.body()) ?? {};
    if (form.intent === 'logout') return redirectWithSession('/', null);
    const viewerId = viewerOf(ctx);
    if (!viewerId) return redirect('/login', 303);
    const { password: _password, intent: _intent, ...values } = form;
    return formAction(values as Record<string, string>, async () => {
      const blankToNull = (value: string | null | undefined) => (value?.trim() ? value.trim() : null);
      const user = await users.update(viewerId, {
        image: blankToNull(form.image),
        bio: blankToNull(form.bio),
        username: form.username?.trim() || undefined,
        email: form.email?.trim() || undefined,
        password: form.password || undefined,
      });
      return redirect(`/profile/${encodeURIComponent(user.username)}`, 303);
    });
  });
