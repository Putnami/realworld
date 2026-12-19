import { Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../articles/articles.service';
import { loadHome } from '../articles/home.query';
import { viewerId } from '../auth/current';

export default loader()
  .query({ feed: Optional(String), page: Optional(String) })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => loadHome(articles, viewerId(ctx), ctx.queryParams()));
