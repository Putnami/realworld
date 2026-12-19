/** Pure helpers the pages share: they run on the server and in the browser. */

export const DEFAULT_AVATAR = '/default-avatar.svg';

/** The avatar of a user, the default one when the image is null or empty. */
export const avatar = (image: string | null | undefined): string =>
  image && image.trim() !== '' ? image : DEFAULT_AVATAR;

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "December 19, 2026", in UTC so that the server and the browser agree. */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** The page size of every article list. */
export const PAGE_SIZE = 10;

/** A page number from a query parameter: 1 when absent or invalid. */
export function pageNumber(value: string | undefined): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

/** A local path to go back to after an action; anything else goes home. */
export function safePath(value: unknown, fallback = '/'): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : fallback;
}
