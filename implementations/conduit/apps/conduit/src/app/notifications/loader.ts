import { Int, Optional, redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { viewerId } from '../../http/request';
import { NotificationService } from '../../notifications';
import {
  NOTIFICATIONS_PAGE_SIZE as PAGE_SIZE,
  type NotificationsPageData,
  notificationsHref,
} from '../../web/notifications';
import { pageOf } from '../../web/pages';

export default loader()
  .query({ page: Optional(Int) })
  .inject({ notifications: NotificationService })
  .handle(async ({ notifications }, ctx): Promise<NotificationsPageData> => {
    const id = viewerId(ctx);
    if (!id) throw redirect('/login');
    const page = pageOf(ctx.queryParams().page);
    const data = await notifications.list(id, { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
    // Notifications go away with what they are about: a page past the last one shows the last one.
    const last = Math.max(1, Math.ceil(data.notificationsCount / PAGE_SIZE));
    if (page > last) throw redirect(notificationsHref(last));
    return { ...data, page };
  });
