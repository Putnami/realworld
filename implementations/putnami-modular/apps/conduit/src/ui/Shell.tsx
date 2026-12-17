import type { ReactNode } from 'react';
import { avatar, type CurrentUser } from '../lib/view';

export type NavKey = 'home' | 'login' | 'register' | 'editor' | 'settings' | 'bookmarks' | 'profile' | 'none';

function NavItem({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <li className='nav-item'>
      <a className={active ? 'nav-link active' : 'nav-link'} href={href}>
        {children}
      </a>
    </li>
  );
}

/** The navbar, the page and the footer: every page renders its content inside. */
export function Shell({ user, active, children }: { user: CurrentUser | null; active: NavKey; children: ReactNode }) {
  return (
    <>
      <nav className='navbar navbar-light'>
        <div className='container'>
          <a className='navbar-brand' href='/'>
            conduit
          </a>
          <ul className='nav navbar-nav pull-xs-right'>
            <NavItem href='/' active={active === 'home'}>
              Home
            </NavItem>
            {user ? (
              <>
                <NavItem href='/editor' active={active === 'editor'}>
                  <i className='ion-compose' />
                  &nbsp;New Article
                </NavItem>
                <NavItem href='/bookmarks' active={active === 'bookmarks'}>
                  <i className='ion-bookmark' />
                  &nbsp;Bookmarks
                </NavItem>
                <NavItem href='/settings' active={active === 'settings'}>
                  <i className='ion-gear-a' />
                  &nbsp;Settings
                </NavItem>
                <NavItem href={`/profile/${encodeURIComponent(user.username)}`} active={active === 'profile'}>
                  <img src={avatar(user.image)} className='user-pic' alt='' width={26} height={26} />
                  {user.username}
                </NavItem>
              </>
            ) : (
              <>
                <NavItem href='/login' active={active === 'login'}>
                  Sign in
                </NavItem>
                <NavItem href='/register' active={active === 'register'}>
                  Sign up
                </NavItem>
              </>
            )}
          </ul>
        </div>
      </nav>
      {children}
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
}
