import type { HomeData } from '../server/home';
import { ArticleList } from './articles';

/** The home page: the banner, the feed tabs, a page of articles and the popular tags. */
export function Home({ data }: { data: HomeData }) {
  const base =
    data.tab === 'following'
      ? '/?feed=following'
      : data.tab === 'tag'
        ? `/tag/${encodeURIComponent(data.tag ?? '')}`
        : '/';
  const pageHref = (n: number) => {
    if (n === 1) return base;
    return base.includes('?') ? `${base}&page=${n}` : `${base}?page=${n}`;
  };
  const returnTo = data.page > 1 ? pageHref(data.page) : base;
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
                    <a className={data.tab === 'following' ? 'nav-link active' : 'nav-link'} href='/?feed=following'>
                      Your Feed
                    </a>
                  </li>
                ) : null}
                <li className='nav-item'>
                  <a className={data.tab === 'global' ? 'nav-link active' : 'nav-link'} href='/'>
                    Global Feed
                  </a>
                </li>
                {data.tab === 'tag' && (
                  <li className='nav-item'>
                    <a className='nav-link active' href={base}>
                      <i className='ion-pound' /> {data.tag}
                    </a>
                  </li>
                )}
              </ul>
            </div>
            <ArticleList
              articles={data.articles}
              articlesCount={data.articlesCount}
              page={data.page}
              pageHref={pageHref}
              returnTo={returnTo}
              signedIn={data.signedIn}
              empty={
                data.tab === 'following' ? (
                  <div className='empty-feed-message'>
                    Your feed is empty. Follow some authors, or browse the <a href='/'>Global Feed</a>.
                  </div>
                ) : (
                  <div className='empty-feed-message'>No articles are here... yet.</div>
                )
              }
            />
          </div>
          <div className='col-md-3'>
            <div className='sidebar'>
              <p>Popular Tags</p>
              <div className='tag-list'>
                {data.tags.map((tag) => (
                  <a key={tag} href={`/tag/${encodeURIComponent(tag)}`} className='tag-pill tag-default'>
                    {tag}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
