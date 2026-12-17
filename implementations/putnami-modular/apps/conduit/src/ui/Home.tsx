import type { FeedData } from '../lib/feed-loader';
import { ArticleList } from './ArticleList';
import { Shell } from './Shell';

/** The home page and the tag pages: the feed tabs, the articles and the popular tags. */
export function Home({ data }: { data: FeedData }) {
  const { user, feed, tag, page, articles, articlesCount, tags } = data;
  const base =
    feed === 'following' ? '/?feed=following' : feed === 'tag' ? `/tag/${encodeURIComponent(tag ?? '')}` : '/';
  return (
    <Shell user={user} active={feed === 'tag' ? 'none' : 'home'}>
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
                  {user ? (
                    <li className='nav-item'>
                      <a className={feed === 'following' ? 'nav-link active' : 'nav-link'} href='/?feed=following'>
                        Your Feed
                      </a>
                    </li>
                  ) : null}
                  <li className='nav-item'>
                    <a className={feed === 'global' ? 'nav-link active' : 'nav-link'} href='/'>
                      Global Feed
                    </a>
                  </li>
                  {feed === 'tag' ? (
                    <li className='nav-item'>
                      <a className='nav-link active' href={base}>
                        <i className='ion-pound' /> {tag}
                      </a>
                    </li>
                  ) : null}
                </ul>
              </div>
              <ArticleList
                articles={articles}
                articlesCount={articlesCount}
                page={page}
                base={base}
                empty={
                  feed === 'following' ? (
                    <>
                      Your feed is empty. Follow some authors, or read the <a href='/'>Global Feed</a>.
                    </>
                  ) : undefined
                }
              />
            </div>
            <div className='col-md-3'>
              <div className='sidebar'>
                <p>Popular Tags</p>
                <div className='tag-list'>
                  {tags.map((name) => (
                    <a key={name} href={`/tag/${encodeURIComponent(name)}`} className='tag-pill tag-default'>
                      {name}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
