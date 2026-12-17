import { Lang, layout, Outlet, Title, useLoaderData } from '@putnami/web';
import { useEffect } from 'react';
import { avatar } from '../lib/view';

interface LayoutData {
  path: string;
  user: { username: string; email: string; bio: string | null; image: string | null } | null;
}

declare global {
  interface Window {
    __conduit_debug__?: unknown;
  }
}

function NavItem({ href, path, children }: { href: string; path: string; children: React.ReactNode }) {
  return (
    <li className='nav-item'>
      <a className={`nav-link${path === href ? ' active' : ''}`} href={href}>
        {children}
      </a>
    </li>
  );
}

export default layout().render(function RootLayout() {
  const { path, user } = useLoaderData<LayoutData>();

  // The session lives in an httpOnly cookie: the browser never holds the token.
  useEffect(() => {
    window.__conduit_debug__ = {
      getToken: () => null,
      getAuthState: () => (user ? 'authenticated' : 'unauthenticated'),
      getCurrentUser: () => (user ? { ...user, token: '' } : null),
    };
  }, [user]);

  return (
    <>
      <Lang>en</Lang>
      <Title>Conduit</Title>
      <link
        rel='stylesheet'
        href='https://cdnjs.cloudflare.com/ajax/libs/ionicons/2.0.1/css/ionicons.min.css'
        precedence='default'
      />
      <link
        rel='stylesheet'
        href='https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,600,700|Lora:400,700'
        precedence='default'
      />
      <link rel='stylesheet' href='/styles.css' precedence='default' />
      <nav className='navbar navbar-light'>
        <div className='container'>
          <a className='navbar-brand' href='/'>
            conduit
          </a>
          <ul className='nav navbar-nav pull-xs-right'>
            <NavItem href='/' path={path}>
              Home
            </NavItem>
            {user ? (
              <>
                <NavItem href='/editor' path={path}>
                  <i className='ion-compose' />
                  &nbsp;New Article
                </NavItem>
                <NavItem href='/bookmarks' path={path}>
                  Bookmarks
                </NavItem>
                <NavItem href='/settings' path={path}>
                  <i className='ion-gear-a' />
                  &nbsp;Settings
                </NavItem>
                <NavItem href={`/profile/${encodeURIComponent(user.username)}`} path={path}>
                  <img src={avatar(user.image)} className='user-pic' alt='' />
                  {user.username}
                </NavItem>
              </>
            ) : (
              <>
                <NavItem href='/login' path={path}>
                  Sign in
                </NavItem>
                <NavItem href='/register' path={path}>
                  Sign up
                </NavItem>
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
