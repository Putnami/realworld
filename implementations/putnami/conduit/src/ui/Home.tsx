import { Link } from '@putnami/web';
import type { FeedData } from '../server/web';
import { ArticleList } from './ArticleList';
import { useViewer } from './viewer';

export interface HomeData {
  feed: FeedData;
  tags: string[];
  tab: 'global' | 'following' | 'tag';
  tag?: string;
}

export function Home({ feed, tags, tab, tag }: HomeData) {
  const viewer = useViewer();
  const base = tab === 'tag' ? `/tag/${encodeURIComponent(tag ?? '')}` : '/';
  const pageHref = (n: number) => {
    const query = new URLSearchParams();
    if (tab === 'following') query.set('feed', 'following');
    if (n > 1) query.set('page', String(n));
    const qs = query.toString();
    return qs ? `${base}?${qs}` : base;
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
                {viewer && (
                  <li className='nav-item'>
                    <Link className={`nav-link${tab === 'following' ? ' active' : ''}`} to='/?feed=following'>
                      Your Feed
                    </Link>
                  </li>
                )}
                <li className='nav-item'>
                  <Link className={`nav-link${tab === 'global' ? ' active' : ''}`} to='/'>
                    Global Feed
                  </Link>
                </li>
                {tab === 'tag' && (
                  <li className='nav-item'>
                    <Link className='nav-link active' to={base}>
                      <i className='ion-pound' /> {tag}
                    </Link>
                  </li>
                )}
              </ul>
            </div>
            <ArticleList
              articles={feed.articles}
              page={feed.page}
              pageCount={feed.pageCount}
              pageHref={pageHref}
              empty={
                tab === 'following' ? (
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
                {tags.length === 0 && <span>No tags are here... yet.</span>}
                {tags.map((t) => (
                  <Link key={t} to={`/tag/${encodeURIComponent(t)}`} className='tag-pill tag-default'>
                    {t}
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
