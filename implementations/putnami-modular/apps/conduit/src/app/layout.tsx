import { Lang, Link, layout, Outlet, Script, Style, Title, useLoaderData, useLocation } from '@putnami/web';
import { avatarOf, type LayoutData } from '../lib/format';

function NavLink({ to, children }: { to: string; children: React.ReactNode }) {
  const { pathname } = useLocation();
  return (
    <li className='nav-item'>
      <Link to={to} className={`nav-link${pathname === to ? ' active' : ''}`}>
        {children}
      </Link>
    </li>
  );
}

export default layout().render(function RootLayout() {
  const { user } = useLoaderData<LayoutData>();
  return (
    <>
      <Lang>en</Lang>
      <Title>Conduit</Title>
      <Style href='https://cdnjs.cloudflare.com/ajax/libs/ionicons/2.0.1/css/ionicons.min.css' />
      <Style href='https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,600,700|Lora:400,700' />
      <Style href='/styles.css' />
      <Script src='/conduit-debug.js' />
      <nav className='navbar navbar-light'>
        <div className='container'>
          <Link to='/' className='navbar-brand'>
            conduit
          </Link>
          <ul className='nav navbar-nav pull-xs-right'>
            <NavLink to='/'>Home</NavLink>
            {user ? (
              <>
                <NavLink to='/editor'>
                  <i className='ion-compose' />
                  &nbsp;New Article
                </NavLink>
                <NavLink to='/bookmarks'>
                  <i className='ion-bookmark' />
                  &nbsp;Bookmarks
                </NavLink>
                <NavLink to='/settings'>
                  <i className='ion-gear-a' />
                  &nbsp;Settings
                </NavLink>
                <NavLink to={`/profile/${user.username}`}>
                  <img src={avatarOf(user.image)} className='user-pic' alt='' />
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
      <div id='conduit-session' hidden data-user={user ? JSON.stringify(user) : ''} />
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
