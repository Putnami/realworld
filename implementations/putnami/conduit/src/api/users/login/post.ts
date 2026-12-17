import { endpoint } from '@putnami/application';
import { login } from '../../../server/conduit';
import { wrapped } from '../../../server/http';

export default endpoint().handle(async (ctx) => ({ user: await login(await wrapped(ctx, 'user')) }));
