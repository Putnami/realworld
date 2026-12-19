import type { ArticleSummary } from 'articles';
import { avatar, formatDate, PAGE_SIZE } from '../lib/format';
import { PostForm } from './forms';

/** One article in a list, with its favorite button, which posts to the article's action. */
export function ArticlePreview({
  article,
  returnTo,
  signedIn,
}: {
  article: ArticleSummary;
  returnTo: string;
  signedIn: boolean;
}) {
  const author = `/profile/${encodeURIComponent(article.author.username)}`;
  const button = (
    <button
      type='submit'
      className={`btn btn-sm pull-xs-right ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}
    >
      <i className='ion-heart' /> {article.favoritesCount}
    </button>
  );
  return (
    <div className='article-preview'>
      <div className='article-meta'>
        <a href={author}>
          <img src={avatar(article.author.image)} alt='' width={32} height={32} />
        </a>
        <div className='info'>
          <a href={author} className='author'>
            {article.author.username}
          </a>
          <span className='date'>{formatDate(article.createdAt)}</span>
        </div>
        {signedIn ? (
          <PostForm
            action={`/article/${encodeURIComponent(article.slug)}`}
            intent={article.favorited ? 'unfavorite' : 'favorite'}
            fields={{ returnTo }}
          >
            {button}
          </PostForm>
        ) : (
          <form method='get' action='/login' style={{ display: 'inline' }}>
            {button}
          </form>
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
  );
}

/** A page of articles, with the pagination links; `pageHref(n)` builds the URL of page n. */
export function ArticleList({
  articles,
  articlesCount,
  page,
  pageHref,
  returnTo,
  signedIn,
  empty,
}: {
  articles: ArticleSummary[];
  articlesCount: number;
  page: number;
  pageHref: (n: number) => string;
  returnTo: string;
  signedIn: boolean;
  empty: React.ReactNode;
}) {
  const pages = Math.ceil(articlesCount / PAGE_SIZE);
  return (
    <>
      {articles.length === 0 ? empty : null}
      {articles.map((article) => (
        <ArticlePreview key={article.slug} article={article} returnTo={returnTo} signedIn={signedIn} />
      ))}
      {pages > 1 && (
        <ul className='pagination'>
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <li key={n} className={n === page ? 'page-item active' : 'page-item'}>
              <a className='page-link' href={pageHref(n)}>
                {n}
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
