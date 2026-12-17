import { action, invalid } from '@putnami/web';
import type { AuthFailure } from '../../components/AuthForm';
import { login } from '../../server/conduit';
import { attempt, formFields, safeReturn, seeOther } from '../../server/web';

export default action(async (ctx) => {
  const { email, password } = await formFields(ctx);
  const result = await attempt(() => login({ email, password }));
  if (!result.value) return invalid<AuthFailure>({ errors: result.errors ?? {}, email });
  const back = safeReturn(new URL(ctx.req.url).searchParams.get('returnTo') ?? undefined, '/');
  return seeOther(back, { token: result.value.token });
});
