import { Link } from '@putnami/web';
import type { ArticleSummary } from 'articles';
import { ArticleList } from './ui';

export interface HomeData {
  feed: 'global' | 'following' | 'tag';
  tag: string | null;
  page: number;
  articles: ArticleSummary[];
  articlesCount: number;
  tags: string[];
  signedIn: boolean;
}

export function HomeView({ data }: { data: HomeData }) {
  const { feed, tag, page, signedIn } = data;
  const base =
    feed === 'tag' ? `/tag/${encodeURIComponent(tag ?? '')}` : feed === 'following' ? '/?feed=following' : '/';
  const href = (n: number) => (feed === 'following' ? `/?feed=following&page=${n}` : `${base}?page=${n}`);
  const back = page > 1 ? href(page) : base;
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
                {signedIn ? (
                  <li className='nav-item'>
                    <Link to='/?feed=following' className={`nav-link${feed === 'following' ? ' active' : ''}`}>
                      Your Feed
                    </Link>
                  </li>
                ) : null}
                <li className='nav-item'>
                  <Link to='/' className={`nav-link${feed === 'global' ? ' active' : ''}`}>
                    Global Feed
                  </Link>
                </li>
                {feed === 'tag' && (
                  <li className='nav-item'>
                    <Link to={base} className='nav-link active'>
                      <i className='ion-pound' /> {tag}
                    </Link>
                  </li>
                )}
              </ul>
            </div>
            <ArticleList
              articles={data.articles}
              count={data.articlesCount}
              page={page}
              href={href}
              back={back}
              signedIn={signedIn}
              empty={
                feed === 'following' ? (
                  <>
                    Your feed is empty. Follow authors to see their articles here, or browse the{' '}
                    <Link to='/'>Global Feed</Link>.
                  </>
                ) : undefined
              }
            />
          </div>
          <div className='col-md-3'>
            <div className='sidebar'>
              <p>Popular Tags</p>
              <div className='tag-list'>
                {data.tags.map((t) => (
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
