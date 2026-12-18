import { ArticleList } from './ArticleList';
import type { ArticleListData } from '../lib/types';

export interface HomeData {
  list: ArticleListData;
  tags: string[];
  feed: 'global' | 'following' | 'tag';
  tag?: string;
  signedIn: boolean;
  path: string;
}

/** The home page body, shared by `/` and `/tag/:tag`. */
export function HomeView({ data }: { data: HomeData }) {
  const { list, tags, feed, tag, signedIn, path } = data;
  const pageHref = (n: number) => {
    if (feed === 'tag')
      return n === 1 ? `/tag/${encodeURIComponent(tag ?? '')}` : `/tag/${encodeURIComponent(tag ?? '')}?page=${n}`;
    if (feed === 'following') return n === 1 ? '/?feed=following' : `/?feed=following&page=${n}`;
    return n === 1 ? '/' : `/?page=${n}`;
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
                {signedIn ? (
                  <li className='nav-item'>
                    <a className={`nav-link${feed === 'following' ? ' active' : ''}`} href='/?feed=following'>
                      Your Feed
                    </a>
                  </li>
                ) : null}
                <li className='nav-item'>
                  <a className={`nav-link${feed === 'global' ? ' active' : ''}`} href='/'>
                    Global Feed
                  </a>
                </li>
                {feed === 'tag' && (
                  <li className='nav-item'>
                    <a className='nav-link active' href={`/tag/${encodeURIComponent(tag ?? '')}`}>
                      <i className='ion-pound' /> {tag}
                    </a>
                  </li>
                )}
              </ul>
            </div>
            <ArticleList
              data={list}
              pageHref={pageHref}
              returnTo={path}
              signedIn={signedIn}
              empty={
                feed === 'following' ? (
                  <>
                    Your feed is empty. Follow some authors, or browse the <a href='/'>Global Feed</a>.
                  </>
                ) : undefined
              }
            />
          </div>
          <div className='col-md-3'>
            <div className='sidebar'>
              <p>Popular Tags</p>
              <div className='tag-list'>
                {tags.map((t) => (
                  <a key={t} href={`/tag/${encodeURIComponent(t)}`} className='tag-pill tag-default'>
                    {t}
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
