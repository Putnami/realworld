import { endpoint, Int, Optional } from '@putnami/application';
import { SearchService } from 'search';
import { viewerId } from '../../../http/request';

export default endpoint()
  .query({
    q: Optional(String),
    sort: Optional(String),
    limit: Optional(Int),
    offset: Optional(Int),
  })
  .inject({ search: SearchService })
  .handle(async (ctx) => ctx.deps.search.search(ctx.queryParams(), viewerId(ctx)));
