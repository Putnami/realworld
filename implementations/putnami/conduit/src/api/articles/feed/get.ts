import { endpoint, Optional } from '@putnami/application';
import { ArticleService } from '../../../articles/articles.service';
import { requireViewer } from '../../../auth/current';

export default endpoint()
  .query({ limit: Optional(String), offset: Optional(String) })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ctx.deps.articles.feed(requireViewer(ctx), ctx.queryParams()));
