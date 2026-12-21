import { Link } from '@putnami/web';
import type { FeedData } from '../web/pages';
import { ArticleList } from './ArticleList';

function feedHref(data: FeedData, page: number): string {
  const base = data.feed === 'tag' ? `/tag/${encodeURIComponent(data.tag ?? '')}` : '/';
  const params = new URLSearchParams();
  if (data.feed === 'following') params.set('feed', 'following');
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

/** The home page: banner, feed tabs, the article list and the popular tags. */
export function HomeView({ data }: { data: FeedData }) {
  const here = feedHref(data, data.page);
  return (
    <div className='home-page'>
      <div className='banner'>
        <div className='container'>
          <h1 className='logo-font'>conduit</h1>
          <p>A place to share your knowledge.</p>
        </div>
      </div>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-9'>
            <div className='feed-toggle'>
              <ul className='nav nav-pills outline-active'>
                {data.signedIn ? (
                  <li className='nav-item'>
                    <Link className={`nav-link${data.feed === 'following' ? ' active' : ''}`} to='/?feed=following'>
                      Your Feed
                    </Link>
                  </li>
                ) : null}
                <li className='nav-item'>
                  <Link className={`nav-link${data.feed === 'global' ? ' active' : ''}`} to='/'>
                    Global Feed
                  </Link>
                </li>
                {data.feed === 'tag' ? (
                  <li className='nav-item'>
                    <Link className='nav-link active' to={`/tag/${encodeURIComponent(data.tag ?? '')}`}>
                      <i className='ion-pound' /> {data.tag}
                    </Link>
                  </li>
                ) : null}
              </ul>
            </div>
            <ArticleList
              articles={data.articles}
              articlesCount={data.articlesCount}
              page={data.page}
              hrefOf={(page) => feedHref(data, page)}
              here={here}
              signedIn={data.signedIn}
              empty={
                data.feed === 'following' ? (
                  <>
                    Your feed is empty. Follow some authors, or browse the <Link to='/'>Global Feed</Link>.
                  </>
                ) : undefined
              }
            />
          </div>
          <div className='col-md-3'>
            <div className='sidebar'>
              <p>Popular Tags</p>
              <div className='tag-list'>
                {data.tags.map((tag) => (
                  <Link key={tag} to={`/tag/${encodeURIComponent(tag)}`} className='tag-pill tag-default'>
                    {tag}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
