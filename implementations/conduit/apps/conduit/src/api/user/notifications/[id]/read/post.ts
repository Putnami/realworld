import { endpoint } from '@putnami/application';
import { NotificationService } from 'notifications';
import { signedInId } from '../../../../../http/request';

export default endpoint()
  .params({ id: String })
  .secure()
  .csrfExempt()
  .inject({ notifications: NotificationService })
  .handle(async (ctx) => ({ notification: await ctx.deps.notifications.markRead(signedInId(ctx), ctx.params.id) }));
