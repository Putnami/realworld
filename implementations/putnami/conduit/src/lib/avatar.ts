/** The image of a user, or the default avatar when they have none. */
export const avatarOf = (image: string | null | undefined): string => (image && image.trim() !== '' ? image : '/default-avatar.svg');

/** A date as the templates show it, such as "January 20, 2026". */
export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
