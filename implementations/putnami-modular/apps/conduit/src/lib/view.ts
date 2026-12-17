/** Pure helpers the pages share: no server import, so the client build takes them. */

export const DEFAULT_AVATAR = '/default-avatar.svg';

/** The avatar of a user, the default one when its image is null or empty. */
export const avatar = (image: string | null | undefined) => (image && image.trim() !== '' ? image : DEFAULT_AVATAR);

/** "January 20, 2026": the same text on the server and in the browser. */
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** The signed-in user as the navbar and the forms need it. */
export interface CurrentUser {
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
}

export const PAGE_SIZE = 10;

/** The page number of a `?page=` parameter: 1 for anything that is not a positive integer. */
export function pageNumber(value: string | null | undefined): number {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}
