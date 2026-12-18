/** Shapes the loaders hand to the pages: plain data, no server import. */
export interface ProfileView {
  username: string;
  bio: string | null;
  image: string | null;
  following: boolean;
}

export interface ArticleView {
  slug: string;
  title: string;
  description: string;
  tagList: string[];
  createdAt: string;
  updatedAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: ProfileView;
}

export interface ViewerView {
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
}

export interface ArticleListData {
  articles: ArticleView[];
  articlesCount: number;
  page: number;
  pageSize: number;
}

export interface FormFailure {
  errors: string[];
}

export const PAGE_SIZE = 10;
