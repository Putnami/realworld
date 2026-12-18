import { Lang, Link, layout, Outlet, Style, Title, useLoaderData, useLocation } from '@putnami/web';
import { useEffect } from 'react';
import { avatar, type Viewer } from '../lib/types';
import { ViewerContext } from '../ui/viewer';
import './styles.css';

function NavLink({ to, children, path }: { to: string; children: React.ReactNode; path: string }) {
  return (
    <li className='nav-item'>
      <Link className={`nav-link${path === to ? ' active' : ''}`} to={to}>
        {children}
      </Link>
    </li>
  );
}

declare global {
  interface Window {
    __conduit_debug__?: unknown;
  }
}

export default layout().render(function RootLayout() {
  const { viewer } = useLoaderData<{ viewer: Viewer | null }>();
  const { pathname } = useLocation();

  useEffect(() => {
    // The token stays in an httpOnly cookie: the debug interface reports the state, never the token.
    window.__conduit_debug__ = {
      getToken: () => null,
      getAuthState: () => (viewer ? 'authenticated' : 'unauthenticated'),
      getCurrentUser: () => (viewer ? { ...viewer, token: '' } : null),
    };
  }, [viewer]);

  return (
    <ViewerContext.Provider value={viewer}>
      <Lang>en</Lang>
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
            <NavLink to='/' path={pathname}>
              Home
            </NavLink>
            {viewer ? (
              <>
                <NavLink to='/editor' path={pathname}>
                  <i className='ion-compose' />
                  &nbsp;New Article
                </NavLink>
                <NavLink to='/settings' path={pathname}>
                  <i className='ion-gear-a' />
                  &nbsp;Settings
                </NavLink>
                <NavLink to={`/profile/${viewer.username}`} path={pathname}>
                  <img src={avatar(viewer.image)} className='user-pic' alt={viewer.username} />
                  {viewer.username}
                </NavLink>
              </>
            ) : (
              <>
                <NavLink to='/login' path={pathname}>
                  Sign in
                </NavLink>
                <NavLink to='/register' path={pathname}>
                  Sign up
                </NavLink>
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
          <span className='attribution'>
            An interactive learning project. Code &amp; design licensed under MIT.
          </span>
        </div>
      </footer>
    </ViewerContext.Provider>
  );
});
