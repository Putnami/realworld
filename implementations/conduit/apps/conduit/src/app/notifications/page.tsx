import { CsrfInput, Form, Link, page, useActionData, useLoaderData } from '@putnami/web';
import { ErrorList } from '../../components/ErrorList';
import { Pagination } from '../../components/Pagination';
import type { FormFailure } from '../../lib/view';
import type { Notification } from '../../notifications';
import { NOTIFICATIONS_PAGE_SIZE, type NotificationsPageData, notificationsHref } from '../../web/notifications';

function NotificationText({ notification }: { notification: Notification }) {
  const { type, actor, article } = notification;
  return (
    <span>
      <Link to={`/profile/${encodeURIComponent(actor.username)}`}>{actor.username}</Link>
      {type === 'follow' ? ' followed you' : type === 'favorite' ? ' favorited ' : ' commented on '}
      {article ? <Link to={`/article/${article.slug}`}>{article.title}</Link> : null}
    </span>
  );
}

function NotificationItem({ notification, page }: { notification: Notification; page: number }) {
  return (
    <div className='article-preview' data-testid='notification' data-read={String(notification.read)}>
      <NotificationText notification={notification} />
      {notification.read ? null : (
        <Form method='post' style={{ display: 'inline' }}>
          <CsrfInput />
          <input type='hidden' name='intent' value='markRead' />
          <input type='hidden' name='id' value={notification.id} />
          <input type='hidden' name='page' value={String(page)} />
          <button type='submit' data-testid='mark-read' className='btn btn-sm btn-outline-secondary pull-xs-right'>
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
    <div className='home-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-9'>
            <div className='feed-toggle'>
              <ul className='nav nav-pills outline-active'>
                <li className='nav-item'>
                  <span className='nav-link active'>Your Notifications</span>
                </li>
              </ul>
            </div>
            <ErrorList errors={failed?.errors} />
            {data.unreadCount > 0 ? (
              <Form method='post'>
                <CsrfInput />
                <input type='hidden' name='intent' value='markAllRead' />
                <input type='hidden' name='page' value={String(data.page)} />
                <button type='submit' data-testid='mark-all-read' className='btn btn-sm btn-outline-primary'>
                  Mark all as read
                </button>
              </Form>
            ) : null}
            {data.notificationsCount === 0 ? (
              <div className='article-preview' data-testid='notifications-empty'>
                No notifications yet.
              </div>
            ) : (
              data.notifications.map((notification) => (
                <NotificationItem key={notification.id} notification={notification} page={data.page} />
              ))
            )}
            <Pagination
              count={data.notificationsCount}
              pageSize={NOTIFICATIONS_PAGE_SIZE}
              page={data.page}
              hrefOf={notificationsHref}
            />
          </div>
        </div>
      </div>
    </div>
  );
});
