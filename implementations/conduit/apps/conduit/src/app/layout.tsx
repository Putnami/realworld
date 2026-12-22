import { Link, layout, Outlet, Style, Title, useLoaderData, useLocation, useRevalidator } from '@putnami/web';
import { useEffect, useRef } from 'react';
import { avatar, type LayoutData } from '../lib/view';

function NavLink({ to, testId, children }: { to: string; testId?: string; children: React.ReactNode }) {
  const { pathname } = useLocation();
  return (
    <li className='nav-item'>
      <Link className={`nav-link${pathname === to ? ' active' : ''}`} to={to} data-testid={testId}>
        {children}
      </Link>
    </li>
  );
}

/**
 * Keeps the unread count current: a link to another page loads the data of that page and not the
 * layout's, so the layout asks for its own when a navigation brought it none.
 */
function useFreshLayoutData(data: LayoutData) {
  const { pathname } = useLocation();
  const { revalidate } = useRevalidator();
  const seen = useRef({ pathname, data });
  useEffect(() => {
    const stale = seen.current.pathname !== pathname && seen.current.data === data;
    seen.current = { pathname, data };
    if (stale && data.user) revalidate();
  }, [pathname, data, revalidate]);
}

export default layout().render(function RootLayout() {
  const data = useLoaderData<LayoutData>();
  const { user, unreadCount } = data;
  useFreshLayoutData(data);
  return (
    <>
      <Title>Conduit</Title>
      <Style href='https://cdnjs.cloudflare.com/ajax/libs/ionicons/2.0.1/css/ionicons.min.css' />
      <Style href='https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,600,700|Lora:400,700' />
      <Style href='/styles.css' />
      <nav className='navbar navbar-light'>
        <div className='container'>
          <Link className='navbar-brand' to='/'>
            conduit
          </Link>
          <ul className='nav navbar-nav pull-xs-right'>
            <NavLink to='/'>Home</NavLink>
            <NavLink to='/search'>Search</NavLink>
            {user ? (
              <>
                <NavLink to='/editor'>
                  <i className='ion-compose' />
                  &nbsp;New Article
                </NavLink>
                <NavLink to='/bookmarks'>Bookmarks</NavLink>
                <NavLink to='/notifications' testId='notifications-link'>
                  Notifications
                  {unreadCount > 0 ? (
                    <span className='unread-count' data-testid='unread-count'>
                      {unreadCount}
                    </span>
                  ) : null}
                </NavLink>
                <NavLink to='/settings'>
                  <i className='ion-gear-a' />
                  &nbsp;Settings
                </NavLink>
                <NavLink to={`/profile/${user.username}`}>
                  <img src={avatar(user.image)} className='user-pic' alt='' />
                  {user.username}
                </NavLink>
              </>
            ) : (
              <>
                <NavLink to='/login'>Sign in</NavLink>
                <NavLink to='/register'>Sign up</NavLink>
              </>
            )}
          </ul>
        </div>
      </nav>
      <Outlet />
      <footer>
        <div className='container'>
          <Link to='/' className='logo-font'>
            conduit
          </Link>
          <span className='attribution'>An interactive learning project. Code &amp; design licensed under MIT.</span>
        </div>
      </footer>
    </>
  );
});
