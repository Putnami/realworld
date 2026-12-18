import { endpoint } from '@putnami/application';
import { listTags } from '../../server/articles';

/** GET /api/tags */
export default endpoint().handle(async () => ({ tags: await listTags() }));
