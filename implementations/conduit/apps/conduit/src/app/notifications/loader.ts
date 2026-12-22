import { Int, Optional, redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { viewerId } from '../../http/request';
import { NotificationService } from '../../notifications';
import { NOTIFICATIONS_PAGE_SIZE, type NotificationsPageData } from '../../web/notifications';
import { pageOf } from '../../web/pages';

export default loader()
  .query({ page: Optional(Int) })
  .inject({ notifications: NotificationService })
  .handle(async ({ notifications }, ctx): Promise<NotificationsPageData> => {
    const id = viewerId(ctx);
    if (!id) throw redirect('/login');
    const page = pageOf(ctx.queryParams().page);
    const window = { limit: NOTIFICATIONS_PAGE_SIZE, offset: (page - 1) * NOTIFICATIONS_PAGE_SIZE };
    return { ...(await notifications.list(id, window)), page };
  });
