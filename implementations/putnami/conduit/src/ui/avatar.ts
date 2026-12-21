/** The default avatar of a user without an image. */
export const DEFAULT_AVATAR = '/default-avatar.svg';

/** The image of a user when it is a safe http(s) or relative URL, else the default avatar. */
export function avatar(image: string | null | undefined): string {
  if (!image) return DEFAULT_AVATAR;
  const trimmed = image.trim();
  if (/^https?:\/\/[^\s"'<>]+$/i.test(trimmed) || /^\/[^/\s"'<>][^\s"'<>]*$/.test(trimmed)) return trimmed;
  return DEFAULT_AVATAR;
}

/** "January 20, 2026", the date line of an article or comment. */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}
