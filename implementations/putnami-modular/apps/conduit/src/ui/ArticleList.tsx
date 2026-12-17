import { CsrfInput } from '@putnami/web';
import type { Article } from 'articles';
import { avatar, formatDate, PAGE_SIZE } from '../lib/view';

type Preview = Omit<Article, 'body'>;

function FavoriteButton({ article }: { article: Preview }) {
  return (
    <form method='post' className='pull-xs-right'>
      <CsrfInput />
      <input type='hidden' name='slug' value={article.slug} />
      <button
        type='submit'
        name='intent'
        value={article.favorited ? 'unfavorite' : 'favorite'}
        className={article.favorited ? 'btn btn-primary btn-sm' : 'btn btn-outline-primary btn-sm'}
      >
        <i className='ion-heart' /> {article.favoritesCount}
      </button>
    </form>
  );
}

/** A preview; its favorite button posts to the page's action, which sends a signed-out visitor to the login page. */
function ArticlePreview({ article }: { article: Preview }) {
  const profile = `/profile/${encodeURIComponent(article.author.username)}`;
  return (
    <div className='article-preview'>
      <div className='article-meta'>
        <a href={profile}>
          <img src={avatar(article.author.image)} alt='' width={32} height={32} />
        </a>
        <div className='info'>
          <a href={profile} className='author'>
            {article.author.username}
          </a>
          <span className='date'>{formatDate(article.createdAt)}</span>
        </div>
        <FavoriteButton article={article} />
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

/** The link of page `n` of a list at `base`, which may carry other query parameters. */
function pageHref(base: string, n: number): string {
  const [path, query = ''] = base.split('?');
  const params = new URLSearchParams(query);
  params.delete('page');
  if (n > 1) params.set('page', String(n));
  const search = params.toString();
  return search ? `${path}?${search}` : (path ?? '/');
}

/** A list of article previews with its pagination; `base` is the URL of its first page. */
export function ArticleList({
  articles,
  articlesCount,
  page,
  base,
  empty,
  emptyClassName = 'article-preview empty-feed-message',
}: {
  articles: Preview[];
  articlesCount: number;
  page: number;
  base: string;
  empty?: React.ReactNode;
  /** The classes of the empty-list message. */
  emptyClassName?: string;
}) {
  if (articles.length === 0) {
    return <div className={emptyClassName}>{empty ?? 'No articles are here... yet.'}</div>;
  }
  const pages = Math.ceil(articlesCount / PAGE_SIZE);
  return (
    <>
      {articles.map((article) => (
        <ArticlePreview key={article.slug} article={article} />
      ))}
      {pages > 1 ? (
        <nav>
          <ul className='pagination'>
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <li key={n} className={n === page ? 'page-item active' : 'page-item'}>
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
