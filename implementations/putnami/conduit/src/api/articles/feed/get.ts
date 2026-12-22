import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../articles/articles.service';
import { requireViewer } from '../../../auth/viewer';
import { pageOf, paging } from '../../../articles/paging';

export default endpoint()
  .secure()
  .query(paging)
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const viewer = requireViewer(ctx);
    return ctx.deps.articles.list({ ...pageOf(ctx.queryParams()), feedOf: viewer }, viewer);
  });
