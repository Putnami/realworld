export const DEFAULT_AVATAR = '/default-avatar.svg';

/** An avatar URL safe for `src`: http(s) only, else the default avatar. */
export function avatar(image: string | null | undefined): string {
  if (!image) return DEFAULT_AVATAR;
  const url = image.trim();
  return /^https?:\/\/[^\s"'<>]+$/i.test(url) ? url : DEFAULT_AVATAR;
}

/** "January 20, 2026", the same on the server and in the browser. */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}
