import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { addComment, deleteArticle, deleteComment, setFavorite } from '../../../server/articles';
import { ApiError } from '../../../server/errors';
import { formFields, requireViewer, safeRedirect } from '../../../server/web';

/** Favorite, comment, delete: each form of the article page names its intent. */
export default action()
  .params({ slug: String })
  .handle(async (ctx) => {
    const viewer = requireViewer(ctx);
    const fields = await formFields(ctx);
    const slug = ctx.params.slug;
    const here = `/article/${encodeURIComponent(slug)}`;
    try {
      switch (fields['intent']) {
        case 'favorite':
        case 'unfavorite':
          await setFavorite(viewer, slug, fields['intent'] === 'favorite');
          break;
        case 'comment':
          await addComment(viewer, slug, { body: fields['body'] ?? '' });
          break;
        case 'deleteComment':
          await deleteComment(viewer, slug, fields['commentId'] ?? '');
          break;
        case 'delete':
          await deleteArticle(viewer, slug);
          return redirect('/', 303);
      }
    } catch (error) {
      // A blank comment or a vanished target: show the article again.
      if (!(error instanceof ApiError)) throw error;
    }
    return redirect(safeRedirect(fields['redirectTo'], here), 303);
  });
