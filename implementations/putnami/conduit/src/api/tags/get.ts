import { endpoint } from '@putnami/application';
import { tags } from '../../server/conduit';

export default endpoint().handle(async () => ({ tags: await tags() }));
