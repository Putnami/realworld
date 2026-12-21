import { Lang, Link, layout, Outlet, Style, Title, useLoaderData, useLocation } from '@putnami/web';
import { avatar } from '../ui/avatar';
import type { Viewer } from '../ui/types';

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
  const { viewer } = useLoaderData<{ viewer: Viewer | null }>();
  return (
    <>
      <Lang>en</Lang>
      <Title>Conduit</Title>
      <Style href='https://cdnjs.cloudflare.com/ajax/libs/ionicons/2.0.1/css/ionicons.min.css' />
      <Style href='https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,600,700|Lora:400,700' />
      <Style href='/styles.css' />
      <nav className='navbar navbar-light'>
        <div className='container'>
          <Link to='/' className='navbar-brand'>
            conduit
          </Link>
          <ul className='nav navbar-nav pull-xs-right'>
            <NavLink to='/'>Home</NavLink>
            {viewer ? (
              <>
                <NavLink to='/editor'>
                  <i className='ion-compose' />
                  &nbsp;New Article
                </NavLink>
                <NavLink to='/settings'>
                  <i className='ion-gear-a' />
                  &nbsp;Settings
                </NavLink>
                <NavLink to={`/profile/${viewer.username}`}>
                  <img src={avatar(viewer.image)} className='user-pic' alt='' />
                  {viewer.username}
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
