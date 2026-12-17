import { page, useLoaderData } from '@putnami/web';
import { ArticleList } from '../../ui/ArticleList';
import { Shell } from '../../ui/Shell';
import type { BookmarksData } from './loader';

export default page().render(function BookmarksPage() {
  const { user, page: current, articles, articlesCount } = useLoaderData<BookmarksData>();
  return (
    <Shell user={user} active='bookmarks'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-10 offset-md-1 col-xs-12'>
            <h1>Bookmarks</h1>
            <ArticleList
              articles={articles}
              articlesCount={articlesCount}
              page={current}
              base='/bookmarks'
              empty='No bookmarks yet.'
              emptyClassName='article-preview'
            />
          </div>
        </div>
      </div>
    </Shell>
  );
});
