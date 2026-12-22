import { page, useLoaderData } from '@putnami/web';
import type { ArticlePage } from '../../articles';
import { ArticleList } from '../../components/ArticleList';

export default page().render(function BookmarksPage() {
  const data = useLoaderData<ArticlePage & { page: number }>();
  const hrefOf = (n: number) => (n > 1 ? `/bookmarks?page=${n}` : '/bookmarks');
  return (
    <div className='home-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-9'>
            <div className='feed-toggle'>
              <ul className='nav nav-pills outline-active'>
                <li className='nav-item'>
                  <span className='nav-link active'>Your Bookmarks</span>
                </li>
              </ul>
            </div>
            {data.articles.length === 0 ? (
              <div className='article-preview'>No bookmarks yet.</div>
            ) : (
              <ArticleList
                articles={data.articles}
                articlesCount={data.articlesCount}
                page={data.page}
                hrefOf={hrefOf}
                here={hrefOf(data.page)}
                signedIn
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
