import { action } from '@putnami/web';
import { ArticleService } from '../../../articles/articles.service';
import { saveFromEditor } from '../../../articles/editor.form';
import { viewerId } from '../../../auth/current';

export default action()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) =>
    saveFromEditor(articles, viewerId(ctx), (await ctx.body<Record<string, string>>()) ?? {}, ctx.params.slug),
  );
