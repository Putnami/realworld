import { redirect } from '@putnami/application';
import { action, invalid } from '@putnami/web';
import { NotificationService } from 'notifications';
import { viewerId } from '../../http/request';
import { notificationsHref } from '../../lib/notifications';
import type { FormFailure } from '../../lib/view';
import { errorLines } from '../../web/session';

export default action()
  .inject({ notifications: NotificationService })
  .handle(async ({ notifications }, ctx) => {
    const id = viewerId(ctx);
    if (!id) return redirect('/login', 303);
    const form = (await ctx.body<Record<string, string>>()) ?? {};
    try {
      switch (form['intent']) {
        case 'read':
          await notifications.markRead(id, form['id'] ?? '');
          break;
        case 'readAll':
          await notifications.markAllRead(id);
          break;
        default:
          return invalid<FormFailure>({ errors: ['intent is unknown'] });
      }
      return redirect(notificationsHref(Math.floor(Number(form['page'])) || 1), 303);
    } catch (error) {
      return invalid<FormFailure>({ errors: errorLines(error) });
    }
  });
