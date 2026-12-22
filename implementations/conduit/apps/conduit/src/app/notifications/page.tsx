import { CsrfInput, Form, Link, page, useActionData, useLoaderData } from '@putnami/web';
import type { Notification } from 'notifications';
import { ErrorList } from '../../components/ErrorList';
import { Pagination } from '../../components/Pagination';
import { type NotificationsPageData, notificationsHref } from '../../lib/notifications';
import type { FormFailure } from '../../lib/view';

const ACTED = { follow: 'followed you', favorite: 'favorited', comment: 'commented on' };

function NotificationItem({ notification, page }: { notification: Notification; page: number }) {
  const { id, type, read, actor, article } = notification;
  return (
    <div className='notification' data-testid='notification' data-read={read ? 'true' : 'false'}>
      <span className='notification-text'>
        <Link to={`/profile/${encodeURIComponent(actor.username)}`}>{actor.username}</Link> {ACTED[type]}
        {article ? (
          <>
            {' '}
            <Link to={`/article/${article.slug}`}>{article.title}</Link>
          </>
        ) : null}
      </span>
      {read ? null : (
        <Form method='post'>
          <CsrfInput />
          <input type='hidden' name='intent' value='read' />
          <input type='hidden' name='id' value={id} />
          <input type='hidden' name='page' value={String(page)} />
          <button type='submit' data-testid='mark-read' className='btn btn-sm btn-outline-secondary'>
            Mark as read
          </button>
        </Form>
      )}
    </div>
  );
}

export default page().render(function NotificationsPage() {
  const data = useLoaderData<NotificationsPageData>();
  const result = useActionData<unknown, FormFailure>();
  const failed = result && !result.ok ? result : undefined;
  return (
    <div className='notifications-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-xs-12 col-md-10 offset-md-1'>
            <h1>Notifications</h1>
            <ErrorList errors={failed?.errors} />
            {data.unreadCount > 0 ? (
              <Form method='post'>
                <CsrfInput />
                <input type='hidden' name='intent' value='readAll' />
                <input type='hidden' name='page' value={String(data.page)} />
                <button type='submit' data-testid='mark-all-read' className='btn btn-sm btn-outline-primary'>
                  Mark all as read
                </button>
              </Form>
            ) : null}
            {data.notificationsCount === 0 ? (
              <p data-testid='notifications-empty'>No notifications yet.</p>
            ) : (
              data.notifications.map((notification) => (
                <NotificationItem key={notification.id} notification={notification} page={data.page} />
              ))
            )}
            <Pagination pages={data.pages} page={data.page} hrefOf={notificationsHref} />
          </div>
        </div>
      </div>
    </div>
  );
});
