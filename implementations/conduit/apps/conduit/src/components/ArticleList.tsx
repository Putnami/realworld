import { Link } from '@putnami/web';
import type { ArticleListItem } from '../articles';
import { avatar, formatDate } from '../lib/view';
import { FavoriteButton } from './buttons';

export const PAGE_SIZE = 10;

interface ArticleListProps {
  articles: readonly ArticleListItem[];
  articlesCount: number;
  page: number;
  /** The URL of a page of this list. */
  hrefOf: (page: number) => string;
  /** Where a favorite click comes back to. */
  here: string;
  signedIn: boolean;
  empty?: React.ReactNode;
}

export function ArticlePreview({
  article,
  here,
  signedIn,
}: {
  article: ArticleListItem;
  here: string;
  signedIn: boolean;
}) {
  return (
    <div className='article-preview'>
      <div className='article-meta'>
        <Link to={`/profile/${article.author.username}`}>
          <img src={avatar(article.author.image)} alt='' />
        </Link>
        <div className='info'>
          <Link to={`/profile/${article.author.username}`} className='author'>
            {article.author.username}
          </Link>
          <span className='date'>{formatDate(article.createdAt)}</span>
        </div>
        {signedIn ? (
          <FavoriteButton
            slug={article.slug}
            favorited={article.favorited}
            count={article.favoritesCount}
            redirectTo={here}
          />
        ) : (
          <button type='button' className='btn btn-outline-primary btn-sm pull-xs-right' disabled>
            <i className='ion-heart' /> {article.favoritesCount}
          </button>
        )}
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

export function ArticleList({ articles, articlesCount, page, hrefOf, here, signedIn, empty }: ArticleListProps) {
  if (articles.length === 0) {
    return <div className='empty-feed-message'>{empty ?? 'No articles are here... yet.'}</div>;
  }
  const pages = Math.ceil(articlesCount / PAGE_SIZE);
  return (
    <>
      {articles.map((article) => (
        <ArticlePreview key={article.slug} article={article} here={here} signedIn={signedIn} />
      ))}
      {pages > 1 ? (
        <nav>
          <ul className='pagination'>
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <li key={n} className={`page-item${n === page ? ' active' : ''}`}>
                <Link className='page-link' to={hrefOf(n)}>
                  {n}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </>
  );
}
