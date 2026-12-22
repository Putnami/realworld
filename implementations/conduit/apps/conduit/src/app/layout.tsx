import { Link, layout, Outlet, Style, Title, useLoaderData, useLocation } from '@putnami/web';
import { avatar, type LayoutData } from '../lib/view';

interface NavLinkProps {
  to: string;
  children: React.ReactNode;
  /** Loads the page as a new document, which also reloads the data of this layout. */
  reloadDocument?: boolean;
  'data-testid'?: string;
}

function NavLink({ to, children, ...link }: NavLinkProps) {
  const { pathname } = useLocation();
  return (
    <li className='nav-item'>
      <Link className={`nav-link${pathname === to ? ' active' : ''}`} to={to} {...link}>
        {children}
      </Link>
    </li>
  );
}

export default layout().render(function RootLayout() {
  const { user, unreadCount } = useLoaderData<LayoutData>();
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
                <NavLink to='/notifications' reloadDocument data-testid='notifications-link'>
                  Notifications
                  {unreadCount > 0 ? (
                    <>
                      {' '}
                      <span
                        className='tag-pill'
                        style={{ background: '#5cb85c', color: '#fff', fontSize: '0.8rem' }}
                        data-testid='unread-count'
                      >
                        {unreadCount}
                      </span>
                    </>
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
