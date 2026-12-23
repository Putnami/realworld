import { page, useLoaderData } from '@putnami/web';
import type { ArticleList as Articles } from 'articles';
import { ArticleList } from '../../components/article-preview';

export default page().render(function BookmarksPage() {
  const data = useLoaderData<Articles & { page: number }>();
  return (
    <div className='container page'>
      <div className='row'>
        <div className='col-md-9'>
          <h1>Bookmarks</h1>
          <ArticleList
            articles={data.articles}
            articlesCount={data.articlesCount}
            page={data.page}
            hrefOf={(n) => (n > 1 ? `/bookmarks?page=${n}` : '/bookmarks')}
            empty={<div className='article-preview'>No bookmarks yet.</div>}
          />
        </div>
      </div>
    </div>
  );
});
