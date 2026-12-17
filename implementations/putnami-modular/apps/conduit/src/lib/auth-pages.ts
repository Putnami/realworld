import { IdentityService } from 'identity';
import { action, invalid, loader } from '@putnami/web';
import { Session } from './session';
import type { CurrentUser } from './view';
import { currentUser, type Fields, field, messagesOf, seeOther } from './web';

/** What an auth form shows again after a failure: the typed fields, never the password. */
export interface AuthFailure {
  username: string;
  email: string;
  errors: string[];
}

/** The loader of the login and register pages: signed in already, they go home. */
export const authLoader = () =>
  loader()
    .inject({ session: Session, identity: IdentityService })
    .handle(async ({ session, identity }): Promise<{ user: CurrentUser | null }> => {
      const user = await currentUser(session, identity);
      if (user) return seeOther('/') as never;
      return { user };
    });

/** The action of the login or register form: the identity domain checks it, the cookie keeps the token. */
export const authAction = (mode: 'login' | 'register') =>
  action()
    .inject({ identity: IdentityService })
    .handle(async ({ identity }, ctx) => {
      const fields = ((await ctx.body<Fields>()) ?? {}) as Fields;
      const input = {
        username: field(fields, 'username'),
        email: field(fields, 'email'),
        password: field(fields, 'password'),
      };
      try {
        const user = mode === 'login' ? await identity.login(input) : await identity.register(input);
        return seeOther('/', { token: user.token });
      } catch (error) {
        return invalid<AuthFailure>({ username: input.username, email: input.email, errors: messagesOf(error) });
      }
    });
