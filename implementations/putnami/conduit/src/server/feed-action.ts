import type { Principal } from '@putnami/application';
import type { ConduitService } from './conduit';
import { back, toggleFavorite } from './web';

/** The action of a page whose only form is the favorite button of its article previews. */
export async function feedAction(
  conduit: ConduitService,
  user: Principal | undefined,
  form: Record<string, string> | undefined,
  returnTo: string,
) {
  const intent = form?.['intent'];
  if (intent === 'favorite' || intent === 'unfavorite') {
    await toggleFavorite(conduit, user, form?.['slug'], intent === 'favorite');
  }
  const target = form?.['returnTo'];
  return back(target?.startsWith('/') && !target.startsWith('//') ? target : returnTo);
}

/** The path and query the request came from, to come back to after the action. */
export function selfUrl(req: Request): string {
  const url = new URL(req.url);
  return `${url.pathname}${url.search}`;
}
