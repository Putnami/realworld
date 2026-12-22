import { CsrfInput, Form, Link } from '@putnami/web';
import { avatarOf, formatDate } from '../lib/avatar';
import type { Article } from '../lib/types';

export const PAGE_SIZE = 10;

function FavoriteButton({ article, back }: { article: Article; back: string }) {
  return (
    <Form method='post' action={`/article/${article.slug}`} className='pull-xs-right'>
      <CsrfInput />
      <input type='hidden' name='back' value={back} />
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

export function ArticlePreview({ article, back }: { article: Article; back: string }) {
  return (
    <div className='article-preview'>
      <div className='article-meta'>
        <Link to={`/profile/${article.author.username}`}>
          <img src={avatarOf(article.author.image)} alt={article.author.username} />
        </Link>
        <div className='info'>
          <Link to={`/profile/${article.author.username}`} className='author'>
            {article.author.username}
          </Link>
          <span className='date'>{formatDate(article.createdAt)}</span>
        </div>
        <FavoriteButton article={article} back={back} />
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

/** A page of article previews with its pagination; `pageHref(n)` is the URL of page n. */
export function ArticleList({
  articles,
  articlesCount,
  page,
  pageHref,
  back,
  emptyMessage,
}: {
  articles: Article[];
  articlesCount: number;
  page: number;
  pageHref: (page: number) => string;
  back: string;
  emptyMessage?: React.ReactNode;
}) {
  const pages = Math.ceil(articlesCount / PAGE_SIZE);
  if (articles.length === 0) {
    return <div className='article-preview empty-feed-message'>{emptyMessage ?? 'No articles are here... yet.'}</div>;
  }
  return (
    <>
      {articles.map((article) => (
        <ArticlePreview key={article.slug} article={article} back={back} />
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
