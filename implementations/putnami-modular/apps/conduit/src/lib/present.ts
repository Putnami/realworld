import type { Article, ArticlePage } from 'articles';
import type { AuthenticatedUser } from 'identity';

/** The `user` object of the API: exactly its five keys. */
export const presentUser = (user: AuthenticatedUser) => ({
  user: { email: user.email, token: user.token, username: user.username, bio: user.bio, image: user.image },
});

/** An article of a list: every key but `body`. */
export const listItem = ({ body: _body, ...rest }: Article) => rest;

export const presentPage = (page: ArticlePage) => ({
  articles: page.articles.map(listItem),
  articlesCount: page.articlesCount,
});
