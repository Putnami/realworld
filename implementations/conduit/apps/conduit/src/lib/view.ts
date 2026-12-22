/** Pure helpers and types the pages import: no server code here. */

/** The signed-in user the pages see: never the token, which stays in the httpOnly cookie. */
export interface SessionUser {
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
}

/** What the navbar shows: who is signed in, and how many of their notifications are unread. */
export interface LayoutData {
  user: SessionUser | null;
  unreadCount: number;
}

export const DEFAULT_AVATAR = '/default-avatar.svg';

/** The avatar to show: the user's image when it is an http(s) URL, else the default avatar. */
export function avatar(image: string | null | undefined): string {
  return image && /^https?:\/\//i.test(image) ? image : DEFAULT_AVATAR;
}

/** A date as the templates show it, such as "December 21, 2026". */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

/** The result of a form action that failed: the error lines to list. */
export interface FormFailure {
  errors: string[];
  values?: Record<string, string>;
}
