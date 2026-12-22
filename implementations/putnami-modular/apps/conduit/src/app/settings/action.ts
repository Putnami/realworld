import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { IdentityService } from 'identity';
import { field, formErrors } from '../../lib/forms';
import { signedOut } from '../../lib/session';

export default action()
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx) => {
    const form = ((await ctx.body()) ?? {}) as Record<string, unknown>;
    if (form['intent'] === 'logout') return signedOut('/');
    const id = ctx.user?.sub;
    if (!id) return redirect('/login', 303);
    const values = {
      image: field(form, 'image'),
      username: field(form, 'username'),
      bio: field(form, 'bio'),
      email: field(form, 'email'),
    };
    const password = field(form, 'password');
    try {
      const user = await identity.update(id, { ...values, ...(password ? { password } : {}) });
      return redirect(`/profile/${encodeURIComponent(user.username)}`, 303);
    } catch (error) {
      return formErrors(error, values);
    }
  });
