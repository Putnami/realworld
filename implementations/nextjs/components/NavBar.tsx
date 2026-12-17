"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { avatar } from "@/lib/format";

export type NavUser = { username: string; email: string; bio: string | null; image: string | null };

declare global {
  interface Window {
    __conduit_debug__?: {
      getToken(): string | null;
      getAuthState(): "authenticated" | "unauthenticated" | "unavailable" | "loading";
      getCurrentUser(): (NavUser & { token: string }) | null;
    };
  }
}

function NavItem({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <li className="nav-item">
      <Link className={`nav-link${active ? " active" : ""}`} href={href}>
        {children}
      </Link>
    </li>
  );
}

/**
 * The header. `user` is undefined while the session is loading, null when signed out.
 * The session token lives in an httpOnly cookie, so the debug interface never exposes it.
 */
export function NavBar({ user }: { user: NavUser | null | undefined }) {
  const pathname = usePathname();

  useEffect(() => {
    window.__conduit_debug__ = {
      getToken: () => null,
      getAuthState: () => (user === undefined ? "loading" : user ? "authenticated" : "unauthenticated"),
      getCurrentUser: () => (user ? { ...user, token: "" } : null),
    };
  }, [user]);

  return (
    <nav className="navbar navbar-light">
      <div className="container">
        <Link className="navbar-brand" href="/">
          conduit
        </Link>
        <ul className="nav navbar-nav pull-xs-right">
          <NavItem href="/" active={pathname === "/"}>
            Home
          </NavItem>
          {user === null && (
            <>
              <NavItem href="/login" active={pathname === "/login"}>
                Sign in
              </NavItem>
              <NavItem href="/register" active={pathname === "/register"}>
                Sign up
              </NavItem>
            </>
          )}
          {user && (
            <>
              <NavItem href="/editor" active={pathname === "/editor"}>
                <i className="ion-compose"></i>&nbsp;New Article
              </NavItem>
              <NavItem href="/bookmarks" active={pathname === "/bookmarks"}>
                <i className="ion-bookmark"></i>&nbsp;Bookmarks
              </NavItem>
              <NavItem href="/settings" active={pathname === "/settings"}>
                <i className="ion-gear-a"></i>&nbsp;Settings
              </NavItem>
              <NavItem href={`/profile/${user.username}`} active={pathname === `/profile/${user.username}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={avatar(user.image)} className="user-pic" alt="" />
                {user.username}
              </NavItem>
            </>
          )}
        </ul>
      </div>
    </nav>
  );
}
