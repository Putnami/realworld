import { action, invalid } from '@putnami/web';
import type { AuthFailure } from '../../components/AuthForm';
import { register } from '../../server/conduit';
import { attempt, formFields, safeReturn, seeOther } from '../../server/web';

export default action(async (ctx) => {
  const { username, email, password } = await formFields(ctx);
  const result = await attempt(() => register({ username, email, password }));
  if (!result.value) return invalid<AuthFailure>({ errors: result.errors ?? {}, username, email });
  const back = safeReturn(new URL(ctx.req.url).searchParams.get('returnTo') ?? undefined, '/');
  return seeOther(back, { token: result.value.token });
});
