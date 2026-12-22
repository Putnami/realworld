import { Int, Optional, redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { NotificationService } from 'notifications';
import { viewerId } from '../../http/request';
import { NOTIFICATIONS_PAGE_SIZE, type NotificationsPageData, notificationsHref } from '../../lib/notifications';
import { pageOf } from '../../web/pages';

export default loader()
  .query({ page: Optional(Int) })
  .inject({ notifications: NotificationService })
  .handle(async ({ notifications }, ctx): Promise<NotificationsPageData> => {
    const id = viewerId(ctx);
    if (!id) throw redirect('/login');
    const page = pageOf(ctx.queryParams().page);
    const list = await notifications.list(id, {
      limit: NOTIFICATIONS_PAGE_SIZE,
      offset: (page - 1) * NOTIFICATIONS_PAGE_SIZE,
    });
    const pages = Math.max(1, Math.ceil(list.notificationsCount / NOTIFICATIONS_PAGE_SIZE));
    // Notifications go away with what they are about: the last page may no longer exist.
    if (page > pages) throw redirect(notificationsHref(pages));
    return { ...list, page, pages };
  });
