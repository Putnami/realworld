import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../articles/articles.service';
import { requireViewer } from '../../../auth/session';
import { orNotFound } from '../../../lib/page-errors';
import { UserService } from '../../../users/users.service';
import type { EditorValues } from '../../../ui/editor';

/** The article to edit: only its author edits it. */
export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService, users: UserService })
  .handle(async ({ articles, users }, ctx): Promise<EditorValues> => {
    const viewer = requireViewer(ctx);
    const article = await orNotFound(() => articles.get(ctx.params.slug, viewer));
    const user = await users.require(viewer);
    if (article.author.username !== user.username) redirect(`/article/${article.slug}`, 303);
    return {
      title: article.title,
      description: article.description,
      body: article.body ?? '',
      tagList: article.tagList,
    };
  });
