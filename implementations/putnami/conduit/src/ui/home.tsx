import { Link } from '@putnami/web';
import { ArticleList, Pagination } from './article-preview';
import type { ArticleList as List } from './types';

export interface HomeData {
  tab: 'global' | 'following' | 'tag';
  tag?: string;
  page: number;
  list: List;
  tags: string[];
  signedIn: boolean;
}

/** The home page: the feed tabs, a page of previews and the popular tags. */
export function HomeView({ data }: { data: HomeData }) {
  const { tab, tag, page, list, tags, signedIn } = data;
  const base = tab === 'tag' ? `/tag/${encodeURIComponent(tag ?? '')}` : '/';
  const query = tab === 'following' ? 'feed=following' : '';
  const returnTo = `${base}${query || page > 1 ? `?${[query, page > 1 ? `page=${page}` : ''].filter(Boolean).join('&')}` : ''}`;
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
                    <Link to='/?feed=following' className={`nav-link${tab === 'following' ? ' active' : ''}`}>
                      Your Feed
                    </Link>
                  </li>
                ) : null}
                <li className='nav-item'>
                  <Link to='/' className={`nav-link${tab === 'global' ? ' active' : ''}`}>
                    Global Feed
                  </Link>
                </li>
                {tab === 'tag' ? (
                  <li className='nav-item'>
                    <Link to={base} className='nav-link active'>
                      <i className='ion-pound' /> {tag}
                    </Link>
                  </li>
                ) : null}
              </ul>
            </div>
            <ArticleList
              articles={list.articles}
              returnTo={returnTo}
              empty={
                tab === 'following' ? (
                  <>
                    Your feed is empty. Follow some authors, or browse the <Link to='/'>Global Feed</Link>.
                  </>
                ) : undefined
              }
            />
            <Pagination count={list.articlesCount} page={page} base={base} query={query} />
          </div>
          <div className='col-md-3'>
            <div className='sidebar'>
              <p>Popular Tags</p>
              <div className='tag-list'>
                {tags.map((name) => (
                  <Link key={name} to={`/tag/${encodeURIComponent(name)}`} className='tag-pill tag-default'>
                    {name}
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
