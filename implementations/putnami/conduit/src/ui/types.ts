/** The signed-in user the pages know: enough for the header and the author checks. */
export interface Viewer {
  username: string;
  image: string | null;
}

export type { Article, ArticleList } from '../articles/articles.service';
export type { Comment } from '../comments/comments.service';
export type { Profile } from '../users/users.service';
