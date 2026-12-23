import { Link } from '@putnami/web';
import type { HomeData } from '../server/home';
import { ArticleList } from './article-preview';

export function HomeView({ data }: { data: HomeData }) {
  const hrefOf = (n: number) => {
    const base = data.tab === 'tag' ? `/tag/${encodeURIComponent(data.tag as string)}` : '/';
    const params = new URLSearchParams();
    if (data.tab === 'following') params.set('feed', 'following');
    if (n > 1) params.set('page', String(n));
    const query = params.toString();
    return query ? `${base}?${query}` : base;
  };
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
                {data.signedIn && (
                  <li className='nav-item'>
                    <Link to='/?feed=following' className={`nav-link${data.tab === 'following' ? ' active' : ''}`}>
                      Your Feed
                    </Link>
                  </li>
                )}
                <li className='nav-item'>
                  <Link to='/' className={`nav-link${data.tab === 'global' ? ' active' : ''}`}>
                    Global Feed
                  </Link>
                </li>
                {data.tab === 'tag' && (
                  <li className='nav-item'>
                    <Link to={`/tag/${encodeURIComponent(data.tag as string)}`} className='nav-link active'>
                      <i className='ion-pound' /> {data.tag}
                    </Link>
                  </li>
                )}
              </ul>
            </div>
            <ArticleList
              articles={data.articles}
              articlesCount={data.articlesCount}
              page={data.page}
              hrefOf={hrefOf}
              empty={
                data.tab === 'following' ? (
                  <div className='empty-feed-message article-preview'>
                    Your feed is empty. Follow some authors, or browse the <Link to='/'>Global Feed</Link>.
                  </div>
                ) : (
                  <div className='empty-feed-message article-preview'>No articles are here... yet.</div>
                )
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
