import { CsrfInput, Form, Link } from '@putnami/web';
import type { ArticleSummary } from 'articles';
import { avatarOf, formatDate, PAGE_SIZE } from '../lib/format';

export function ArticleMeta({ article }: { article: ArticleSummary }) {
  return (
    <>
      <Link to={`/profile/${article.author.username}`}>
        <img src={avatarOf(article.author.image)} alt={article.author.username} />
      </Link>
      <div className='info'>
        <Link to={`/profile/${article.author.username}`} className='author'>
          {article.author.username}
        </Link>
        <span className='date'>{formatDate(article.createdAt)}</span>
      </div>
    </>
  );
}

export function ArticlePreview({ article }: { article: ArticleSummary }) {
  return (
    <div className='article-preview'>
      <div className='article-meta'>
        <ArticleMeta article={article} />
        <Form method='post' className='pull-xs-right'>
          <CsrfInput />
          <input type='hidden' name='slug' value={article.slug} />
          <button
            type='submit'
            name='intent'
            value={article.favorited ? 'unfavorite' : 'favorite'}
            className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}
          >
            <i className='ion-heart' /> {`${article.favoritesCount}`}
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

/** The articles of a list and its pagination; `hrefOf(n)` gives the address of page n. */
export function ArticleList({
  articles,
  articlesCount,
  page,
  hrefOf,
  empty,
}: {
  articles: ArticleSummary[];
  articlesCount: number;
  page: number;
  hrefOf: (n: number) => string;
  empty: React.ReactNode;
}) {
  const pages = Math.ceil(articlesCount / PAGE_SIZE);
  if (articles.length === 0) return <>{empty}</>;
  return (
    <>
      {articles.map((article) => (
        <ArticlePreview key={article.slug} article={article} />
      ))}
      {pages > 1 && (
        <nav>
          <ul className='pagination'>
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <li key={n} className={`page-item${n === page ? ' active' : ''}`}>
                <Link to={hrefOf(n)} className='page-link'>
                  {`${n}`}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
