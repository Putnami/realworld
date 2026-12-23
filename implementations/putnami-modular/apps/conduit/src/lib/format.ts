/** Pure helpers the pages share: they run on the server and in the browser. */

export const DEFAULT_AVATAR = '/default-avatar.svg';

export const avatarOf = (image: string | null | undefined) => (image && image.trim() !== '' ? image : DEFAULT_AVATAR);

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' });

export const PAGE_SIZE = 10;

export interface CurrentUser {
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
}

/** The data of the root layout, readable from any page with useRouteLoaderData('root-layout'). */
export interface LayoutData {
  user: CurrentUser | null;
}
