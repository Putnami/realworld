import { Lang, layout, Link, Outlet, Style, Title, useLoaderData, useLocation } from '@putnami/web';
import { avatar } from '../components/ui';

export interface LayoutData {
  user: { username: string; image: string | null } | null;
}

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
      <Style href='/app.css' />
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
                <NavLink to='/bookmarks'>Bookmarks</NavLink>
                <NavLink to='/settings'>
                  <i className='ion-gear-a' />
                  &nbsp;Settings
                </NavLink>
                <NavLink to={`/profile/${encodeURIComponent(user.username)}`}>
                  <img src={avatar(user.image)} className='user-pic' alt='' width={26} height={26} />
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
