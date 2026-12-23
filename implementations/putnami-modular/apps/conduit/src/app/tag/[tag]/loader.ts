import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import { homeData } from '../../../server/home';

export default loader()
  .inject({ articles: ArticleService })
  .handle(({ articles }, ctx) => homeData(articles, ctx as never, decodeURIComponent(ctx.params['tag'] as string)));
