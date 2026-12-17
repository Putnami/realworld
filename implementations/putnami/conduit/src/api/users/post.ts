import { endpoint, json } from '@putnami/application';
import { register } from '../../server/conduit';
import { wrapped } from '../../server/http';

export default endpoint().handle(async (ctx) => {
  const user = await register(await wrapped(ctx, 'user'));
  return json({ user }, { status: 201 });
});
