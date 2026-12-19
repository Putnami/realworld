/** The signed-in user as the pages see it: no token, which stays in the httpOnly cookie. */
export interface Viewer {
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
}

export interface LayoutData {
  viewer: Viewer | null;
}
