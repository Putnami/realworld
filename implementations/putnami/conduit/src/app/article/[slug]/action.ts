import { action } from '@putnami/web';
import { currentUserId } from '../../../server/auth';
import {
  addComment,
  bookmark,
  deleteArticle,
  deleteComment,
  favorite,
  follow,
  unbookmark,
} from '../../../server/conduit';
import { attempt, formFields, safeReturn, seeOther } from '../../../server/web';

/** Every form of the article page, and the favorite buttons of the lists, post here with an intent. */
export default action(async (ctx) => {
  const slug = ctx.params['slug'] ?? '';
  const here = `/article/${encodeURIComponent(slug)}`;
  const userId = currentUserId(ctx);
  if (!userId) return seeOther('/login');
  const fields = await formFields(ctx);
  const back = safeReturn(fields['returnTo'], here);

  switch (fields['intent']) {
    case 'favorite':
    case 'unfavorite':
      await attempt(() => favorite(slug, userId, fields['intent'] === 'favorite'));
      return seeOther(back);
    case 'follow':
    case 'unfollow':
      await attempt(() => follow(fields['username'] ?? '', userId, fields['intent'] === 'follow'));
      return seeOther(back);
    case 'bookmark':
      await attempt(() => bookmark(slug, userId));
      return seeOther(here);
    case 'unbookmark':
      await attempt(() => unbookmark(slug, userId));
      return seeOther(here);
    case 'delete':
      await attempt(() => deleteArticle(slug, userId));
      return seeOther('/');
    case 'comment':
      await attempt(() => addComment(slug, userId, { body: fields['body'] }));
      return seeOther(here);
    case 'deleteComment':
      await attempt(() => deleteComment(slug, Number(fields['commentId']), userId));
      return seeOther(here);
    default:
      return seeOther(here);
  }
});
