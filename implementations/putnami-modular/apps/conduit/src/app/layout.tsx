import { Lang, layout, Outlet, Style, Title, useLoaderData, useLocation } from '@putnami/web';
import { useEffect } from 'react';
import { avatar } from '../lib/format';
import type { LayoutData } from '../lib/viewer';

declare global {
  interface Window {
    __conduit_debug__?: unknown;
  }
}

function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <li className='nav-item'>
      <a className={active ? 'nav-link active' : 'nav-link'} href={href}>
        {children}
      </a>
    </li>
  );
}

export default layout().render(function RootLayout() {
  const { viewer } = useLoaderData<LayoutData>();
  const { pathname } = useLocation();

  // The debug interface of the E2E contract; the token itself stays in an httpOnly cookie.
  useEffect(() => {
    window.__conduit_debug__ = {
      getToken: () => null,
      getAuthState: () => (viewer ? 'authenticated' : 'unauthenticated'),
      getCurrentUser: () => (viewer ? { ...viewer, token: '' } : null),
    };
  }, [viewer]);

  return (
    <>
      <Lang>en</Lang>
      <Title>Conduit</Title>
      <Style href='https://cdnjs.cloudflare.com/ajax/libs/ionicons/2.0.1/css/ionicons.min.css' />
      <Style href='https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,600,700|Lora:400,700' />
      <Style href='/styles.css' />
      {/* Icons keep a size when the icon font cannot load, so that they stay clickable. */}
      <Style>{'i[class^="ion-"]{display:inline-block;min-width:0.75em;min-height:0.75em}'}</Style>
      <nav className='navbar navbar-light'>
        <div className='container'>
          <a className='navbar-brand' href='/'>
            conduit
          </a>
          <ul className='nav navbar-nav pull-xs-right'>
            <NavLink href='/' active={pathname === '/'}>
              Home
            </NavLink>
            {viewer ? (
              <>
                <NavLink href='/editor' active={pathname.startsWith('/editor')}>
                  <i className='ion-compose' />
                  &nbsp;New Article
                </NavLink>
                <NavLink href='/bookmarks' active={pathname === '/bookmarks'}>
                  Bookmarks
                </NavLink>
                <NavLink href='/settings' active={pathname === '/settings'}>
                  <i className='ion-gear-a' />
                  &nbsp;Settings
                </NavLink>
                <NavLink href={`/profile/${viewer.username}`} active={pathname === `/profile/${viewer.username}`}>
                  <img src={avatar(viewer.image)} className='user-pic' alt='' width={26} height={26} />
                  {viewer.username}
                </NavLink>
              </>
            ) : (
              <>
                <NavLink href='/login' active={pathname === '/login'}>
                  Sign in
                </NavLink>
                <NavLink href='/register' active={pathname === '/register'}>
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
          <a href='/' className='logo-font'>
            conduit
          </a>
          <span className='attribution'>An interactive learning project. Code &amp; design licensed under MIT.</span>
        </div>
      </footer>
    </>
  );
});
