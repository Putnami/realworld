import { endpoint } from '@putnami/application';
import { signedInId } from '../../../../../http/request';
import { NotificationService } from '../../../../../notifications';

export default endpoint()
  .params({ id: String })
  .secure()
  .csrfExempt()
  .inject({ notifications: NotificationService })
  .handle(async (ctx) => ({
    notification: await ctx.deps.notifications.markRead(signedInId(ctx), ctx.params.id),
  }));
