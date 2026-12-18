import { layout, Outlet, Script, Style, Title, useLoaderData, useLocation } from '@putnami/web';
import { avatar } from '../lib/format';
import type { LayoutData } from './layout.loader';

function NavLink({ href, current, children }: { href: string; current: string; children: React.ReactNode }) {
  return (
    <li className='nav-item'>
      <a className={`nav-link${current === href ? ' active' : ''}`} href={href}>
        {children}
      </a>
    </li>
  );
}

export default layout().render(function RootLayout() {
  const { viewer } = useLoaderData<LayoutData>();
  const { pathname } = useLocation();
  const debug = {
    authState: viewer ? 'authenticated' : 'unauthenticated',
    user: viewer ? { ...viewer, token: '' } : null,
  };
  return (
    <>
      <Title>Conduit</Title>
      <Style href='https://cdnjs.cloudflare.com/ajax/libs/ionicons/2.0.1/css/ionicons.min.css' />
      <Style href='https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,600,700|Lora:400,700' />
      <Style href='/styles.css' />
      <nav className='navbar navbar-light'>
        <div className='container'>
          <a className='navbar-brand' href='/'>
            conduit
          </a>
          <ul className='nav navbar-nav pull-xs-right'>
            <NavLink href='/' current={pathname}>
              Home
            </NavLink>
            {viewer ? (
              <>
                <NavLink href='/editor' current={pathname}>
                  <i className='ion-compose' />
                  &nbsp;New Article
                </NavLink>
                <NavLink href='/bookmarks' current={pathname}>
                  <i className='ion-bookmark' />
                  &nbsp;Bookmarks
                </NavLink>
                <NavLink href='/settings' current={pathname}>
                  <i className='ion-gear-a' />
                  &nbsp;Settings
                </NavLink>
                <NavLink href={`/profile/${viewer.username}`} current={pathname}>
                  <img src={avatar(viewer.image)} className='user-pic' alt='' width={26} height={26} />
                  {viewer.username}
                </NavLink>
              </>
            ) : (
              <>
                <NavLink href='/login' current={pathname}>
                  Sign in
                </NavLink>
                <NavLink href='/register' current={pathname}>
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
      {/* The debug interface of the E2E selector contract, read by /conduit-debug.js; the token stays in its httpOnly cookie. */}
      <script id='conduit-debug' type='application/json'>
        {JSON.stringify(debug)}
      </script>
      <Script src='/conduit-debug.js' />
    </>
  );
});
