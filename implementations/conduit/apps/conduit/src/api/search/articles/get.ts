import { endpoint, Int, Optional } from '@putnami/application';
import { viewerId } from '../../../http/request';
import { SearchService } from '../../../search';

export default endpoint()
  .query({
    q: Optional(String),
    sort: Optional(String),
    limit: Optional(Int),
    offset: Optional(Int),
  })
  .inject({ search: SearchService })
  .handle(async (ctx) => ctx.deps.search.search(ctx.queryParams(), viewerId(ctx)));
