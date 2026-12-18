import type { Principal } from '@putnami/application';
import type { ConduitService } from './conduit';
import { feedAction } from './feed-action';
import { requireViewer } from './web';

/** The profile page's forms: follow or unfollow its user, favorite one of its articles. */
export async function profileAction(
  conduit: ConduitService,
  user: Principal | undefined,
  form: Record<string, string>,
  here: string,
) {
  if (form['intent'] === 'follow' || form['intent'] === 'unfollow') {
    await conduit.follow(form['username'] ?? '', requireViewer(user), form['intent'] === 'follow');
  }
  return feedAction(conduit, user, { ...form, returnTo: form['returnTo'] ?? here }, here);
}
