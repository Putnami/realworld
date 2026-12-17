import { CsrfInput } from '@putnami/web';
import type { ArticleDto } from '../lib/types';
import { avatar, formatDate, pageHref } from '../lib/view';

export interface ArticleListProps {
  articles: ArticleDto[];
  articlesCount: number;
  page: number;
  pageSize: number;
  /** The URL of the list's first page, which pagination links extend with `page=N`. */
  base: string;
  signedIn: boolean;
  empty?: React.ReactNode;
}

function FavoriteButton({ article, signedIn, returnTo }: { article: ArticleDto; signedIn: boolean; returnTo: string }) {
  const className = `btn ${article.favorited ? 'btn-primary' : 'btn-outline-primary'} btn-sm pull-xs-right`;
  if (!signedIn) {
    return (
      <a className={className} href={`/login?returnTo=${encodeURIComponent(returnTo)}`}>
        <i className='ion-heart' /> {article.favoritesCount}
      </a>
    );
  }
  return (
    <form method='post' action={`/article/${encodeURIComponent(article.slug)}`} className='pull-xs-right'>
      <CsrfInput />
      <input type='hidden' name='intent' value={article.favorited ? 'unfavorite' : 'favorite'} />
      <input type='hidden' name='returnTo' value={returnTo} />
      <button type='submit' className={className}>
        <i className='ion-heart' /> {article.favoritesCount}
      </button>
    </form>
  );
}

export function ArticlePreview({
  article,
  signedIn,
  returnTo,
}: {
  article: ArticleDto;
  signedIn: boolean;
  returnTo: string;
}) {
  const profile = `/profile/${encodeURIComponent(article.author.username)}`;
  return (
    <div className='article-preview'>
      <div className='article-meta'>
        <a href={profile}>
          <img src={avatar(article.author.image)} alt={article.author.username} />
        </a>
        <div className='info'>
          <a href={profile} className='author'>
            {article.author.username}
          </a>
          <span className='date'>{formatDate(article.createdAt)}</span>
        </div>
        <FavoriteButton article={article} signedIn={signedIn} returnTo={returnTo} />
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
  );
}

export function ArticleList({ articles, articlesCount, page, pageSize, base, signedIn, empty }: ArticleListProps) {
  const pages = Math.ceil(articlesCount / pageSize);
  const returnTo = pageHref(base, page);
  if (articles.length === 0) {
    return <div className='article-preview empty-feed-message'>{empty ?? 'No articles are here... yet.'}</div>;
  }
  return (
    <>
      {articles.map((article) => (
        <ArticlePreview key={article.slug} article={article} signedIn={signedIn} returnTo={returnTo} />
      ))}
      {pages > 1 ? (
        <nav>
          <ul className='pagination'>
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <li key={n} className={`page-item${n === page ? ' active' : ''}`}>
                <a className='page-link' href={pageHref(base, n)}>
                  {n}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </>
  );
}
