import { CsrfInput, Form, Link, useLocation } from '@putnami/web';
import { type Article, avatar, formatDate } from '../lib/types';

export function FavoriteButton({ article, compact }: { article: Article; compact?: boolean }) {
  const label = article.favorited ? 'Unfavorite Article' : 'Favorite Article';
  const location = useLocation();
  return (
    <Form method='post' className={compact ? 'pull-xs-right' : 'inline-form'}>
      <CsrfInput />
      <input type='hidden' name='intent' value={article.favorited ? 'unfavorite' : 'favorite'} />
      <input type='hidden' name='slug' value={article.slug} />
      <input type='hidden' name='returnTo' value={`${location.pathname}${location.search}`} />
      <button
        type='submit'
        className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}
        aria-label={label}
      >
        <i className='ion-heart' />
        {compact ? ` ${article.favoritesCount}` : ` ${label} `}
        {!compact && <span className='counter'>{`(${article.favoritesCount})`}</span>}
      </button>
    </Form>
  );
}

export function ArticlePreview({ article }: { article: Article }) {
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
        <FavoriteButton article={article} compact />
      </div>
      <Link to={`/article/${encodeURIComponent(article.slug)}`} className='preview-link'>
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

export function ArticleList({
  articles,
  page,
  pageCount,
  pageHref,
  empty,
}: {
  articles: Article[];
  page: number;
  pageCount: number;
  pageHref: (page: number) => string;
  empty?: React.ReactNode;
}) {
  if (articles.length === 0) {
    return <div className='empty-feed-message'>{empty ?? 'No articles are here... yet.'}</div>;
  }
  return (
    <>
      {articles.map((article) => (
        <ArticlePreview key={article.slug} article={article} />
      ))}
      {pageCount > 1 && (
        <nav>
          <ul className='pagination'>
            {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
              <li key={n} className={`page-item${n === page ? ' active' : ''}`}>
                <Link className='page-link' to={pageHref(n)}>
                  {String(n)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
