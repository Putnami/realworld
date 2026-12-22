import type { Article } from '../articles';
import type { Comment } from '../comments';
import type { SessionUser } from '../lib/view';

export interface ArticlePageData {
  article: (Article & { bodyHtml: string }) | null;
  comments: Comment[];
  viewer: SessionUser | null;
  bookmarked: boolean;
}
