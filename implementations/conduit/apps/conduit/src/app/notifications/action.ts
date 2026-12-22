import { redirect } from '@putnami/application';
import { action, invalid } from '@putnami/web';
import { viewerId } from '../../http/request';
import type { FormFailure } from '../../lib/view';
import { NotificationService } from '../../notifications';
import { notificationsHref } from '../../web/notifications';
import { pageOf } from '../../web/pages';
import { errorLines } from '../../web/session';

export default action()
  .inject({ notifications: NotificationService })
  .handle(async ({ notifications }, ctx) => {
    const id = viewerId(ctx);
    if (!id) return redirect('/login', 303);
    const form = (await ctx.body<Record<string, string>>()) ?? {};
    const here = notificationsHref(pageOf(Number(form['page'])));
    try {
      switch (form['intent']) {
        case 'markRead':
          await notifications.markRead(id, form['id'] ?? '');
          return redirect(here, 303);
        case 'markAllRead':
          await notifications.markAllRead(id);
          return redirect(here, 303);
        default:
          return invalid<FormFailure>({ errors: ['intent is unknown'] });
      }
    } catch (error) {
      return invalid<FormFailure>({ errors: errorLines(error) });
    }
  });
