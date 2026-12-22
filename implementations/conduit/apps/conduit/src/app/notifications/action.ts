import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { viewerId } from '../../http/request';
import { NotificationService } from '../../notifications';

export default action()
  .inject({ notifications: NotificationService })
  .handle(async ({ notifications }, ctx) => {
    const id = viewerId(ctx);
    if (!id) return redirect('/login', 303);
    const form = (await ctx.body<Record<string, string>>()) ?? {};
    if (form['id']) await notifications.markRead(id, form['id']);
    else await notifications.markAllRead(id);
    return redirect('/notifications', 303);
  });
