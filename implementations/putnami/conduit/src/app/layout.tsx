import { Lang, Link, layout, Outlet, Style, Title, useLoaderData, useLocation } from '@putnami/web';
import { avatar } from '../ui';

export interface LayoutData {
  user: { username: string; image: string | null } | null;
}

function NavItem({ to, children }: { to: string; children: React.ReactNode }) {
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
      <nav className='navbar navbar-light'>
        <div className='container'>
          <Link to='/' className='navbar-brand'>
            conduit
          </Link>
          <ul className='nav navbar-nav pull-xs-right'>
            <NavItem to='/'>Home</NavItem>
            {user ? (
              <>
                <NavItem to='/editor'>
                  <i className='ion-compose' />
                  &nbsp;New Article
                </NavItem>
                <NavItem to='/settings'>
                  <i className='ion-gear-a' />
                  &nbsp;Settings
                </NavItem>
                <NavItem to={`/profile/${user.username}`}>
                  <img src={avatar(user.image)} className='user-pic' alt='' />
                  {user.username}
                </NavItem>
              </>
            ) : (
              <>
                <NavItem to='/login'>Sign in</NavItem>
                <NavItem to='/register'>Sign up</NavItem>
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
