import { CsrfInput, Form, Link } from '@putnami/web';
import type { ArticlePreview } from '../articles';
import { avatar, formatDate } from './format';

export const PAGE_SIZE = 10;

function FavoriteButton({ article, returnTo }: { article: ArticlePreview; returnTo: string }) {
  return (
    <Form method='post' action={`/article/${article.slug}`} className='pull-xs-right'>
      <CsrfInput />
      <input type='hidden' name='returnTo' value={returnTo} />
      <button
        type='submit'
        name='intent'
        value={article.favorited ? 'unfavorite' : 'favorite'}
        className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}
      >
        <i className='ion-heart' /> {article.favoritesCount}
      </button>
    </Form>
  );
}

function Preview({ article, returnTo }: { article: ArticlePreview; returnTo: string }) {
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
        <FavoriteButton article={article} returnTo={returnTo} />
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

/** The previews of a list, an empty message, and the pagination links built by `pageHref`. */
export function ArticleList({
  articles,
  articlesCount,
  page,
  pageHref,
  returnTo,
  empty,
}: {
  articles: ArticlePreview[];
  articlesCount: number;
  page: number;
  pageHref: (page: number) => string;
  returnTo: string;
  /** What an empty list says, instead of the default message. */
  empty?: React.ReactNode;
}) {
  if (articles.length === 0) {
    return <div className='article-preview empty-feed-message'>{empty ?? 'No articles are here... yet.'}</div>;
  }
  const pages = Math.ceil(articlesCount / PAGE_SIZE);
  return (
    <>
      {articles.map((article) => (
        <Preview key={article.slug} article={article} returnTo={returnTo} />
      ))}
      {pages > 1 ? (
        <nav>
          <ul className='pagination'>
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <li key={n} className={`page-item${n === page ? ' active' : ''}`}>
                <Link to={pageHref(n)} className='page-link'>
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
