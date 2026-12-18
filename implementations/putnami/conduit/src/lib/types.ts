/** The RealWorld wire shapes, shared by the API, the loaders and the pages. */

export interface User {
  email: string;
  token: string;
  username: string;
  bio: string | null;
  image: string | null;
}

export interface Profile {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

export interface Article {
  slug: string;
  title: string;
  description: string;
  body?: string;
  tagList: string[];
  createdAt: string;
  updatedAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: Profile;
}

export interface Comment {
  id: number;
  createdAt: string;
  updatedAt: string;
  body: string;
  author: Profile;
}

/** RealWorld's error body: `{ errors: { <field>: [<message>] } }`. */
export type ErrorMap = Record<string, string[]>;

/** The signed-in user as the pages see it: never the token, which stays in the httpOnly cookie. */
export interface Viewer {
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
}

export const DEFAULT_AVATAR = '/default-avatar.svg';

/** An avatar URL safe to put in `src`: only http(s) URLs, else the default avatar. */
export function avatar(image: string | null | undefined): string {
  if (!image) return DEFAULT_AVATAR;
  return /^https?:\/\//i.test(image.trim()) ? image : DEFAULT_AVATAR;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export function errorLines(errors: ErrorMap | undefined): string[] {
  if (!errors) return [];
  return Object.entries(errors).flatMap(([field, messages]) => messages.map((m) => `${field} ${m}`));
}
