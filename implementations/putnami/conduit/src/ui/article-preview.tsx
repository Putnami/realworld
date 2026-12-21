import { CsrfInput, Form, Link } from '@putnami/web';
import { avatar, formatDate } from './avatar';
import type { Article } from './types';

/** One card of a feed, with its favorite button, which posts to the article's action and comes back. */
export function ArticlePreview({ article, returnTo }: { article: Article; returnTo: string }) {
  const profile = `/profile/${encodeURIComponent(article.author.username)}`;
  return (
    <div className='article-preview'>
      <div className='article-meta'>
        <Link to={profile}>
          <img src={avatar(article.author.image)} alt={article.author.username} />
        </Link>
        <div className='info'>
          <Link to={profile} className='author'>
            {article.author.username}
          </Link>
          <span className='date'>{formatDate(article.createdAt)}</span>
        </div>
        <Form method='post' action={`/article/${article.slug}`} className='pull-xs-right'>
          <CsrfInput />
          <input type='hidden' name='intent' value={article.favorited ? 'unfavorite' : 'favorite'} />
          <input type='hidden' name='returnTo' value={returnTo} />
          <button type='submit' className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}>
            <i className='ion-heart' /> {article.favoritesCount}
          </button>
        </Form>
      </div>
      <Link to={`/article/${article.slug}`} className='preview-link'>
        <h1>{article.title}</h1>
        <p>{article.description}</p>
        <span>Read more...</span>
        <ul className='tag-list'>
          {article.tagList.map((tag) => (
            <li key={tag} className='tag-default tag-pill tag-outline'>
              {tag}
            </li>
          ))}
        </ul>
      </Link>
    </div>
  );
}

/** The page links of a list: `?page=N`, keeping the other query parameters. */
export function Pagination({
  count,
  page,
  base,
  query,
}: {
  count: number;
  page: number;
  base: string;
  query?: string;
}) {
  const pages = Math.ceil(count / PAGE_SIZE);
  if (pages <= 1) return null;
  const href = (n: number) => {
    const params = new URLSearchParams(query ?? '');
    if (n > 1) params.set('page', String(n));
    const search = params.toString();
    return search ? `${base}?${search}` : base;
  };
  return (
    <ul className='pagination'>
      {Array.from({ length: pages }, (_, index) => index + 1).map((n) => (
        <li key={n} className={`page-item${n === page ? ' active' : ''}`}>
          <Link to={href(n)} className='page-link'>
            {String(n)}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export const PAGE_SIZE = 10;

/** A list of previews, or the message of an empty list. */
export function ArticleList({
  articles,
  returnTo,
  empty,
}: {
  articles: Article[];
  returnTo: string;
  empty?: React.ReactNode;
}) {
  if (articles.length === 0) {
    return <div className='empty-feed-message'>{empty ?? 'No articles are here... yet.'}</div>;
  }
  return (
    <>
      {articles.map((article) => (
        <ArticlePreview key={article.slug} article={article} returnTo={returnTo} />
      ))}
    </>
  );
}
