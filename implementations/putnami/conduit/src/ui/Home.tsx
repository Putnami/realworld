import { Link } from '@putnami/web';
import type { ArticlePreview } from '../articles';
import { ArticleList } from './ArticleList';

export interface HomeData {
  articles: ArticlePreview[];
  articlesCount: number;
  tags: string[];
  page: number;
  feed: 'following' | 'global' | 'tag';
  tag?: string;
  signedIn: boolean;
}

/** The home page: banner, feed tabs, the articles and the popular tags. */
export function Home({ data }: { data: HomeData }) {
  const base = data.feed === 'tag' ? `/tag/${encodeURIComponent(data.tag ?? '')}` : '/';
  const pageHref = (n: number) => {
    const params = new URLSearchParams();
    if (data.feed === 'following') params.set('feed', 'following');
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
                {data.signedIn ? (
                  <li className='nav-item'>
                    <Link to='/?feed=following' className={`nav-link${data.feed === 'following' ? ' active' : ''}`}>
                      Your Feed
                    </Link>
                  </li>
                ) : null}
                <li className='nav-item'>
                  <Link to='/' className={`nav-link${data.feed === 'global' ? ' active' : ''}`}>
                    Global Feed
                  </Link>
                </li>
                {data.feed === 'tag' ? (
                  <li className='nav-item'>
                    <Link to={base} className='nav-link active'>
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
              pageHref={pageHref}
              returnTo={pageHref(data.page)}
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
