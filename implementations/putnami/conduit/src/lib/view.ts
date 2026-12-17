/** Pure view helpers, safe to import from a page. */

export const DEFAULT_AVATAR = '/default-avatar.svg';

/** The avatar to show: the user's image, else the default avatar. */
export function avatar(image: string | null | undefined): string {
  return image && image.trim() !== '' ? image : DEFAULT_AVATAR;
}

/** A date as "January 20, 2026", the same on the server and in the browser. */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/** The URL of page `n` of a list: `base` keeps its own query (`/?feed=following`). */
export function pageHref(base: string, n: number): string {
  if (n <= 1) return base;
  return `${base}${base.includes('?') ? '&' : '?'}page=${n}`;
}
