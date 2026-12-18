import Link from "next/link";
import type { SessionUser } from "@/lib/session";
import { avatar } from "@/lib/format";
import { NavLink } from "./nav-link";

export function Header({ user }: { user: SessionUser | null }) {
  return (
    <nav className="navbar navbar-light">
      <div className="container">
        <Link className="navbar-brand" href="/">
          conduit
        </Link>
        <ul className="nav navbar-nav pull-xs-right">
          <li className="nav-item">
            <NavLink href="/">Home</NavLink>
          </li>
          {user ? (
            <>
              <li className="nav-item">
                <NavLink href="/editor">
                  <i className="ion-compose"></i>&nbsp;New Article
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink href="/settings" document>
                  <i className="ion-gear-a"></i>&nbsp;Settings
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink href={`/profile/${user.username}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={avatar(user.image)} className="user-pic" alt="" />
                  {user.username}
                </NavLink>
              </li>
            </>
          ) : (
            <>
              <li className="nav-item">
                <NavLink href="/login">Sign in</NavLink>
              </li>
              <li className="nav-item">
                <NavLink href="/register">Sign up</NavLink>
              </li>
            </>
          )}
        </ul>
      </div>
    </nav>
  );
}
