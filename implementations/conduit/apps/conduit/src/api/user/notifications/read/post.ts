import { endpoint } from '@putnami/application';
import { NotificationService } from 'notifications';
import { signedInId } from '../../../../http/request';

export default endpoint()
  .secure()
  .csrfExempt()
  .inject({ notifications: NotificationService })
  .handle(async (ctx) => {
    await ctx.deps.notifications.markAllRead(signedInId(ctx));
    return { unreadCount: 0 };
  });
