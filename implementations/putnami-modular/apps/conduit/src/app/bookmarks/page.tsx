import { page, useLoaderData } from '@putnami/web';
import type { ArticlePage } from 'articles';
import { ArticleList } from '../../components/articles';

export default page().render(function BookmarksPage() {
  const data = useLoaderData<ArticlePage & { page: number }>();
  const pageHref = (n: number) => (n === 1 ? '/bookmarks' : `/bookmarks?page=${n}`);
  return (
    <div className='home-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-9'>
            <div className='feed-toggle'>
              <ul className='nav nav-pills outline-active'>
                <li className='nav-item'>
                  <a className='nav-link active' href='/bookmarks'>
                    Bookmarks
                  </a>
                </li>
              </ul>
            </div>
            <ArticleList
              articles={data.articles}
              articlesCount={data.articlesCount}
              page={data.page}
              pageHref={pageHref}
              returnTo={pageHref(data.page)}
              signedIn
              empty={<div className='article-preview'>No bookmarks yet.</div>}
            />
          </div>
        </div>
      </div>
    </div>
  );
});
