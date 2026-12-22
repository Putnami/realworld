import { endpoint } from '@putnami/application';
import { signedInId } from '../../../../http/request';
import { NotificationService } from '../../../../notifications';

export default endpoint()
  .secure()
  .csrfExempt()
  .inject({ notifications: NotificationService })
  .handle(async (ctx) => {
    await ctx.deps.notifications.markAllRead(signedInId(ctx));
    return { unreadCount: 0 };
  });
