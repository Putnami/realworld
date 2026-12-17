import { page, Title, useLoaderData } from '@putnami/web';
import { ArticleList } from '../../components/ArticleList';
import type { ArticleDto } from '../../lib/types';

interface BookmarksData {
  articles: ArticleDto[];
  articlesCount: number;
  page: number;
  pageSize: number;
}

export default page().render(function BookmarksPage() {
  const data = useLoaderData<BookmarksData>();
  return (
    <div className='home-page'>
      <Title>Bookmarks — Conduit</Title>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-9'>
            <h1>Bookmarks</h1>
            <ArticleList {...data} base='/bookmarks' signedIn empty='No bookmarks yet.' />
          </div>
        </div>
      </div>
    </div>
  );
});
