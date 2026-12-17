/** The wire shapes of the RealWorld API, shared by the API routes and the pages. */

export interface UserDto {
  email: string;
  token: string;
  username: string;
  bio: string | null;
  image: string | null;
}

export interface ProfileDto {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

export interface ArticleDto {
  slug: string;
  title: string;
  description: string;
  body?: string;
  tagList: string[];
  createdAt: string;
  updatedAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: ProfileDto;
}

export interface CommentDto {
  id: number;
  createdAt: string;
  updatedAt: string;
  body: string;
  author: ProfileDto;
}

/** Field errors, as the API answers them: `{ "errors": { "email": ["is invalid"] } }`. */
export type FieldErrors = Record<string, string[]>;

/** Flattens field errors to readable lines, such as "email is invalid". */
export function errorLines(errors: FieldErrors | undefined): string[] {
  if (!errors) return [];
  return Object.entries(errors).flatMap(([field, messages]) => messages.map((m) => `${field} ${m}`));
}
