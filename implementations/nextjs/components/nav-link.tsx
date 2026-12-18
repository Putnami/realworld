"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * A navbar link with the `active` class. `document` renders a plain <a> (full page load)
 * instead of a client-side transition; see FRICTIONS.md F9.
 */
export function NavLink({
  href,
  children,
  document = false,
}: {
  href: string;
  children: React.ReactNode;
  document?: boolean;
}) {
  const pathname = usePathname();
  const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  const className = `nav-link${active ? " active" : ""}`;
  if (document) {
    return (
      <a className={className} href={href}>
        {children}
      </a>
    );
  }
  return (
    <Link className={className} href={href}>
      {children}
    </Link>
  );
}
