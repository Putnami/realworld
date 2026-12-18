import { CsrfInput } from '@putnami/web';
import type { ArticlePreview } from '../server/articles';

export const PAGE_SIZE = 10;

export const avatar = (image: string | null | undefined) => image || '/default-avatar.svg';

export const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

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

/** A form that posts to an action, with the CSRF token every action checks. */
export function PostForm({
  action,
  intent,
  redirectTo,
  className,
  children,
}: {
  action: string;
  intent: string;
  redirectTo?: string | undefined;
  className?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <form method='post' action={action} className={className} style={{ display: 'inline' }}>
      <CsrfInput />
      <input type='hidden' name='intent' value={intent} />
      {redirectTo ? <input type='hidden' name='redirectTo' value={redirectTo} /> : null}
      {children}
    </form>
  );
}

function Preview({ article, redirectTo }: { article: ArticlePreview; redirectTo: string }) {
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
        <PostForm
          action={`/article/${encodeURIComponent(article.slug)}`}
          intent={article.favorited ? 'unfavorite' : 'favorite'}
          redirectTo={redirectTo}
        >
          <button
            type='submit'
            className={`btn btn-sm pull-xs-right ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}
          >
            <i className='ion-heart' /> {String(article.favoritesCount)}
          </button>
        </PostForm>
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

/** A list of article previews with its pagination; `pageHref(n)` builds the link of page n. */
export function ArticleList({
  articles,
  articlesCount,
  page,
  pageHref,
  redirectTo,
  empty,
}: {
  articles: ArticlePreview[];
  articlesCount: number;
  page: number;
  pageHref: (page: number) => string;
  redirectTo: string;
  empty?: React.ReactNode;
}) {
  const pages = Math.ceil(articlesCount / PAGE_SIZE);
  if (articles.length === 0) {
    return empty ?? <div className='article-preview empty-feed-message'>No articles are here... yet.</div>;
  }
  return (
    <>
      {articles.map((article) => (
        <Preview key={article.slug} article={article} redirectTo={redirectTo} />
      ))}
      {pages > 1 ? (
        <ul className='pagination'>
          {Array.from({ length: pages }, (_, index) => index + 1).map((n) => (
            <li key={n} className={`page-item${n === page ? ' active' : ''}`}>
              <a className='page-link' href={pageHref(n)}>
                {String(n)}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

/** The page number of `?page=N`, 1 when absent or invalid. */
export const pageOf = (url: string) => {
  const page = Number(new URL(url).searchParams.get('page'));
  return Number.isInteger(page) && page > 0 ? page : 1;
};
