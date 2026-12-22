import { CsrfInput, Form, Link, page, useLoaderData } from '@putnami/web';
import { Pagination } from '../../components/Pagination';
import { formatDate } from '../../lib/view';
import type { Notification, NotificationPage } from '../../notifications';

const VERBS = { follow: 'followed you', favorite: 'favorited', comment: 'commented on' };

function NotificationItem({ notification }: { notification: Notification }) {
  const { actor, article, type, read, id, createdAt } = notification;
  return (
    <div className='card'>
      <div className='card-block'>
        <span data-testid='notification' data-read={String(read)}>
          <Link to={`/profile/${encodeURIComponent(actor.username)}`}>{actor.username}</Link> {VERBS[type]}
          {article ? (
            <>
              {' '}
              <Link to={`/article/${article.slug}`}>{article.title}</Link>
            </>
          ) : null}
          {read ? null : (
            <Form method='post' style={{ display: 'inline' }}>
              <CsrfInput />
              <input type='hidden' name='id' value={id} />
              <button
                type='submit'
                data-testid='mark-read'
                aria-label='Mark as read'
                className='btn btn-sm btn-outline-secondary pull-xs-right'
              >
                <i className='ion-checkmark' />
              </button>
            </Form>
          )}
        </span>
      </div>
      <div className='card-footer'>
        <span className='date-posted'>{formatDate(createdAt)}</span>
      </div>
    </div>
  );
}

export default page().render(function NotificationsPage() {
  const data = useLoaderData<NotificationPage & { page: number; pages: number }>();
  return (
    <div className='container page'>
      <div className='row'>
        <div className='col-md-8 offset-md-2 col-xs-12'>
          <h1>Notifications</h1>
          {data.unreadCount > 0 ? (
            <Form method='post'>
              <CsrfInput />
              <button type='submit' data-testid='mark-all-read' className='btn btn-sm btn-outline-secondary'>
                Mark all as read
              </button>
            </Form>
          ) : null}
          {data.notificationsCount === 0 ? <p data-testid='notifications-empty'>No notifications yet.</p> : null}
          {data.notifications.map((notification) => (
            <NotificationItem key={notification.id} notification={notification} />
          ))}
          <Pagination
            page={data.page}
            pages={data.pages}
            hrefOf={(n) => (n > 1 ? `/notifications?page=${n}` : '/notifications')}
          />
        </div>
      </div>
    </div>
  );
});
