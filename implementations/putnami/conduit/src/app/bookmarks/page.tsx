import { page, useLoaderData } from '@putnami/web';
import type { ArticlePreview } from '../../articles/articles.service';
import { ArticleList, Pagination } from '../../ui/components';

interface BookmarksData {
  articles: ArticlePreview[];
  articlesCount: number;
  page: number;
}

export default page().render(function BookmarksPage() {
  const { articles, articlesCount, page } = useLoaderData<BookmarksData>();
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
            <ArticleList articles={articles} signedIn back='/bookmarks' empty='No bookmarks yet.' />
            <Pagination count={articlesCount} page={page} href={(n) => `/bookmarks?page=${n}`} />
          </div>
        </div>
      </div>
    </div>
  );
});
