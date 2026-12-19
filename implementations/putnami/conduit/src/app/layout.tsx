import { Lang, layout, Outlet, Style, Title, useLocation } from '@putnami/web';
import { avatar } from '../ui/format';
import type { SessionUser } from './layout.loader';
import { useLoaderData } from '@putnami/web';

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
  const { user } = useLoaderData<{ user: SessionUser | null }>();
  const { pathname } = useLocation();
  return (
    <>
      <Lang>en</Lang>
      <Title>Conduit</Title>
      <Style href='https://cdnjs.cloudflare.com/ajax/libs/ionicons/2.0.1/css/ionicons.min.css' />
      <Style href='https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,600,700|Lora:400,700' />
      <Style href='/styles.css' />
      <Style href='/app.css' />
      <nav className='navbar navbar-light'>
        <div className='container'>
          <a className='navbar-brand' href='/'>
            conduit
          </a>
          <ul className='nav navbar-nav pull-xs-right'>
            <NavLink href='/' current={pathname}>
              Home
            </NavLink>
            {user ? (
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
                <NavLink href={`/profile/${encodeURIComponent(user.username)}`} current={pathname}>
                  <img src={avatar(user.image)} className='user-pic' alt='' />
                  {user.username}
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
    </>
  );
});
