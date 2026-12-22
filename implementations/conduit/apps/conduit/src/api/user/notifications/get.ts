import { endpoint, Int, Optional } from '@putnami/application';
import { NotificationService } from 'notifications';
import { signedInId } from '../../../http/request';

export default endpoint()
  .query({ limit: Optional(Int), offset: Optional(Int) })
  .secure()
  .inject({ notifications: NotificationService })
  .handle(async (ctx) => ctx.deps.notifications.list(signedInId(ctx), ctx.queryParams()));
