import { page, useLoaderData } from '@putnami/web';
import { ArticleList } from '../../components/ArticleList';
import type { BookmarksData } from './loader';

export default page().render(function BookmarksPage() {
  const { list, path } = useLoaderData<BookmarksData>();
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
              data={list}
              pageHref={(n) => (n === 1 ? '/bookmarks' : `/bookmarks?page=${n}`)}
              returnTo={path}
              signedIn
              empty='No bookmarks yet.'
            />
          </div>
        </div>
      </div>
    </div>
  );
});
