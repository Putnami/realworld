import { ForbiddenException } from '@putnami/application';
import { loader } from '@putnami/web';
import { ConduitService } from '../../../server/conduit';
import { orNotFound, requireViewer } from '../../../server/web';
import type { EditorValues } from '../../../ui/Editor';

export default loader()
  .params({ slug: String })
  .inject({ conduit: ConduitService })
  .handle(async ({ conduit }, ctx): Promise<{ article: EditorValues }> => {
    const userId = requireViewer(ctx.user);
    const article = await orNotFound(() => conduit.article(ctx.params.slug, userId));
    if (article.authorId !== userId) throw new ForbiddenException('Only the author may edit this article');
    return {
      article: {
        title: article.title,
        description: article.description,
        body: article.body ?? '',
        tagList: article.tagList,
      },
    };
  });
