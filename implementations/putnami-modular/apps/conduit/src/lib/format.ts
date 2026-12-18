export const DEFAULT_AVATAR = '/default-avatar.svg';

/** The avatar to show: the user's image, or the default one when it is null or empty. */
export function avatar(image: string | null | undefined): string {
  return image && image.trim() !== '' ? image : DEFAULT_AVATAR;
}

/** A date in a stable form on the server and in the browser. */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}
