import { page, useLoaderData } from '@putnami/web';
import type { ArticleList as Bookmarks } from 'articles';
import { ArticleList } from '../../components/ui';

export default page().render(function BookmarksPage() {
  const { page: current, articles, articlesCount } = useLoaderData<Bookmarks & { page: number }>();
  const href = (n: number) => `/bookmarks?page=${n}`;
  return (
    <div className='home-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-9'>
            <div className='feed-toggle'>
              <ul className='nav nav-pills outline-active'>
                <li className='nav-item'>
                  <span className='nav-link active'>Bookmarks</span>
                </li>
              </ul>
            </div>
            <ArticleList
              articles={articles}
              count={articlesCount}
              page={current}
              href={href}
              back={current > 1 ? href(current) : '/bookmarks'}
              signedIn
              empty='No bookmarks yet.'
            />
          </div>
        </div>
      </div>
    </div>
  );
});
