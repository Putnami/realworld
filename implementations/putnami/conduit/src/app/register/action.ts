import { action } from '@putnami/web';
import { ConduitService } from '../../server/conduit';
import { attempt, signedIn } from '../../server/web';

export default action()
  .inject({ conduit: ConduitService })
  .handle(async ({ conduit }, ctx) => {
    const form = (await ctx.body<Record<string, string>>()) ?? {};
    const result = await attempt(() => conduit.register(form), {
      username: form['username'] ?? '',
      email: form['email'] ?? '',
    });
    return result.ok ? signedIn(result.value.token) : result.failure;
  });
