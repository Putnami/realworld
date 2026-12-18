import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { setFollowing } from '../../../server/users';
import { formFields, requireViewer, safeRedirect } from '../../../server/web';

/** Follows or unfollows the author, then goes back. */
export default action()
  .params({ username: String })
  .handle(async (ctx) => {
    const viewer = requireViewer(ctx);
    const fields = await formFields(ctx);
    await setFollowing(viewer, ctx.params.username, fields['intent'] === 'follow');
    return redirect(safeRedirect(fields['redirectTo'], `/profile/${encodeURIComponent(ctx.params.username)}`), 303);
  });
