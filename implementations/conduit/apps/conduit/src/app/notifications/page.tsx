import { CsrfInput, Form, Link, page, useActionData, useLoaderData } from '@putnami/web';
import { ErrorList } from '../../components/ErrorList';
import { Pagination } from '../../components/Pagination';
import type { FormFailure } from '../../lib/view';
import type { Notification } from '../../notifications';
import { NOTIFICATIONS_PAGE_SIZE, type NotificationsPageData, notificationsHref } from '../../web/notifications';

/** `<username> followed you`, `<username> favorited <title>` or `<username> commented on <title>`. */
function NotificationText({ notification: { type, actor, article } }: { notification: Notification }) {
  return (
    <span>
      <Link to={`/profile/${encodeURIComponent(actor.username)}`}>{actor.username}</Link>
      {article ? (
        <>
          {type === 'favorite' ? ' favorited ' : ' commented on '}
          <Link to={`/article/${article.slug}`}>{article.title}</Link>
        </>
      ) : (
        ' followed you'
      )}
    </span>
  );
}

function MarkReadButton({ id, page }: { id: string; page: number }) {
  return (
    <Form method='post' style={{ display: 'inline' }}>
      <CsrfInput />
      <input type='hidden' name='intent' value='read' />
      <input type='hidden' name='id' value={id} />
      <input type='hidden' name='page' value={String(page)} />
      <button type='submit' data-testid='mark-read' className='btn btn-sm btn-outline-primary pull-xs-right'>
        Mark as read
      </button>
    </Form>
  );
}

function MarkAllReadButton({ page }: { page: number }) {
  return (
    <Form method='post'>
      <CsrfInput />
      <input type='hidden' name='intent' value='readAll' />
      <input type='hidden' name='page' value={String(page)} />
      <button type='submit' data-testid='mark-all-read' className='btn btn-sm btn-outline-secondary'>
        Mark all as read
      </button>
    </Form>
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
            {data.unreadCount > 0 ? <MarkAllReadButton page={data.page} /> : null}
            {data.notificationsCount === 0 ? (
              <div className='article-preview' data-testid='notifications-empty'>
                No notifications yet.
              </div>
            ) : (
              data.notifications.map((notification) => (
                <div
                  key={notification.id}
                  className='article-preview'
                  data-testid='notification'
                  data-read={String(notification.read)}
                  style={notification.read ? undefined : { fontWeight: 'bold' }}
                >
                  <NotificationText notification={notification} />{' '}
                  {notification.read ? null : <MarkReadButton id={notification.id} page={data.page} />}
                </div>
              ))
            )}
            <Pagination
              page={data.page}
              pages={Math.ceil(data.notificationsCount / NOTIFICATIONS_PAGE_SIZE)}
              hrefOf={notificationsHref}
            />
          </div>
        </div>
      </div>
    </div>
  );
});
