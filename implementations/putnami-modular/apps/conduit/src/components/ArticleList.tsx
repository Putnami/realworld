import type { ReactNode } from 'react';
import type { ArticleListData } from '../lib/types';
import { ArticlePreview } from './ArticlePreview';

/** The previews, the empty message and the pagination of a list. `pageHref(n)` builds the link of page n. */
export function ArticleList({
  data,
  pageHref,
  returnTo,
  signedIn,
  empty,
}: {
  data: ArticleListData;
  pageHref: (page: number) => string;
  returnTo: string;
  signedIn: boolean;
  empty?: ReactNode;
}) {
  const pages = Math.ceil(data.articlesCount / data.pageSize);
  if (data.articles.length === 0) {
    return <div className='article-preview empty-feed-message'>{empty ?? 'No articles are here... yet.'}</div>;
  }
  return (
    <>
      {data.articles.map((article) => (
        <ArticlePreview key={article.slug} article={article} returnTo={returnTo} signedIn={signedIn} />
      ))}
      {pages > 1 && (
        <nav>
          <ul className='pagination'>
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <li key={n} className={`page-item${n === data.page ? ' active' : ''}`}>
                <a className='page-link' href={pageHref(n)}>
                  {n}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
