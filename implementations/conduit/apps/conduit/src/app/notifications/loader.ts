import { Int, Optional, redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { viewerId } from '../../http/request';
import { type NotificationPage, NotificationService } from '../../notifications';
import { pageOf } from '../../web/pages';

const PAGE_SIZE = 20;

export default loader()
  .query({ page: Optional(Int) })
  .inject({ notifications: NotificationService })
  .handle(async ({ notifications }, ctx): Promise<NotificationPage & { page: number; pages: number }> => {
    const id = viewerId(ctx);
    if (!id) throw redirect('/login');
    const page = pageOf(ctx.queryParams().page);
    const list = await notifications.list(id, { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
    return { ...list, page, pages: Math.ceil(list.notificationsCount / PAGE_SIZE) };
  });
