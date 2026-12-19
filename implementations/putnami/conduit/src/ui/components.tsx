import { CsrfInput } from '@putnami/web';
import type { ArticlePreview } from '../articles/articles.service';
import { avatar, formatDate, PAGE_SIZE } from './format';

export function ErrorList({ errors }: { errors?: string[] | undefined }) {
  if (!errors || errors.length === 0) return null;
  return (
    <ul className='error-messages'>
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}

/** A favorite toggle that posts to the article's page and comes back to `back`. */
export function FavoriteButton({ article, back, label }: { article: ArticlePreview; back: string; label?: boolean }) {
  const on = article.favorited;
  return (
    <form
      method='post'
      action={`/article/${encodeURIComponent(article.slug)}`}
      className={label ? 'd-inline' : 'pull-xs-right'}
    >
      <CsrfInput />
      <input type='hidden' name='intent' value={on ? 'unfavorite' : 'favorite'} />
      <input type='hidden' name='back' value={back} />
      <button type='submit' className={`btn btn-sm ${on ? 'btn-primary' : 'btn-outline-primary'}`}>
        <i className='ion-heart' />
        {label
          ? ` ${on ? 'Unfavorite' : 'Favorite'} Article (${article.favoritesCount})`
          : ` ${article.favoritesCount}`}
      </button>
    </form>
  );
}

export function ArticleList({
  articles,
  signedIn,
  back,
  empty,
}: {
  articles: ArticlePreview[];
  signedIn: boolean;
  back: string;
  empty?: React.ReactNode;
}) {
  if (articles.length === 0) {
    return <div className='article-preview empty-feed-message'>{empty ?? 'No articles are here... yet.'}</div>;
  }
  return (
    <>
      {articles.map((article) => (
        <div className='article-preview' key={article.slug}>
          <div className='article-meta'>
            <a href={`/profile/${encodeURIComponent(article.author.username)}`}>
              <img src={avatar(article.author.image)} alt={article.author.username} />
            </a>
            <div className='info'>
              <a href={`/profile/${encodeURIComponent(article.author.username)}`} className='author'>
                {article.author.username}
              </a>
              <span className='date'>{formatDate(article.createdAt)}</span>
            </div>
            {signedIn ? (
              <FavoriteButton article={article} back={back} />
            ) : (
              <span className='btn btn-outline-primary btn-sm pull-xs-right'>
                <i className='ion-heart' /> {article.favoritesCount}
              </span>
            )}
          </div>
          <a href={`/article/${encodeURIComponent(article.slug)}`} className='preview-link'>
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
          </a>
        </div>
      ))}
    </>
  );
}

/** Page links; `href(n)` builds the URL of page n. */
export function Pagination({ count, page, href }: { count: number; page: number; href: (n: number) => string }) {
  const pages = Math.ceil(count / PAGE_SIZE);
  if (pages <= 1) return null;
  return (
    <ul className='pagination'>
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
        <li key={n} className={`page-item${n === page ? ' active' : ''}`}>
          <a className='page-link' href={href(n)}>
            {String(n)}
          </a>
        </li>
      ))}
    </ul>
  );
}
