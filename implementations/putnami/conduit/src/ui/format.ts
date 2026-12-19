/** Pure display helpers, shared by the pages. */

export const DEFAULT_AVATAR = '/default-avatar.svg';

/** The avatar to show: the user's image when it is an http(s) URL, else the default avatar. */
export function avatar(image: string | null | undefined): string {
  return image && /^https?:\/\/[^\s"'<>]+$/i.test(image) ? image : DEFAULT_AVATAR;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export const PAGE_SIZE = 10;
