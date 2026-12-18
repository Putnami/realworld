import { Lang, layout, Meta, Outlet, Style, Title, useLoaderData, useLocation } from '@putnami/web';
import { useEffect } from 'react';
import { avatar } from '../lib/view';

interface SessionUser {
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
}

declare global {
  interface Window {
    __conduit_debug__?: {
      getToken(): string | null;
      getAuthState(): 'authenticated' | 'unauthenticated' | 'unavailable' | 'loading';
      getCurrentUser(): (SessionUser & { token: string }) | null;
    };
  }
}

function NavLink({ href, path, children }: { href: string; path: string; children: React.ReactNode }) {
  return (
    <li className='nav-item'>
      <a className={`nav-link${path === href ? ' active' : ''}`} href={href}>
        {children}
      </a>
    </li>
  );
}

export default layout().render(function RootLayout() {
  const { user } = useLoaderData<{ user: SessionUser | null }>();
  const { pathname } = useLocation();

  // The session lives in an httpOnly cookie: the debug interface reports the state, never the token.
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
      <Meta name='description' content='Conduit, the RealWorld demo application.' />
      <Style href='https://cdnjs.cloudflare.com/ajax/libs/ionicons/2.0.1/css/ionicons.min.css' />
      <Style href='https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,600,700|Lora:400,700' />
      <Style href='/styles.css' />
      <nav className='navbar navbar-light'>
        <div className='container'>
          <a className='navbar-brand' href='/'>
            conduit
          </a>
          <ul className='nav navbar-nav pull-xs-right'>
            <NavLink href='/' path={pathname}>
              Home
            </NavLink>
            {user ? (
              <>
                <NavLink href='/editor' path={pathname}>
                  <i className='ion-compose' />
                  &nbsp;New Article
                </NavLink>
                <NavLink href='/settings' path={pathname}>
                  <i className='ion-gear-a' />
                  &nbsp;Settings
                </NavLink>
                <NavLink href={`/profile/${encodeURIComponent(user.username)}`} path={pathname}>
                  <img src={avatar(user.image)} className='user-pic' alt='' />
                  {user.username}
                </NavLink>
              </>
            ) : (
              <>
                <NavLink href='/login' path={pathname}>
                  Sign in
                </NavLink>
                <NavLink href='/register' path={pathname}>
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
