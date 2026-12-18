import type { ArticlePreview } from '../server/articles';
import { ArticleList } from './view';

export interface HomeData {
  articles: ArticlePreview[];
  articlesCount: number;
  page: number;
  tags: string[];
  loggedIn: boolean;
  feed: 'global' | 'following' | 'tag';
  tag?: string | undefined;
  url: string;
}

function Tab({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <li className='nav-item'>
      <a className={`nav-link${active ? ' active' : ''}`} href={href}>
        {children}
      </a>
    </li>
  );
}

/** The home page: the banner, the feed tabs, the article list and the popular tags. */
export function HomeView({ data }: { data: HomeData }) {
  const { feed, tag } = data;
  const tagHref = (name: string) => `/tag/${encodeURIComponent(name)}`;
  const pageHref = (n: number) =>
    feed === 'tag' && tag
      ? `${tagHref(tag)}?page=${n}`
      : feed === 'following'
        ? `/?feed=following&page=${n}`
        : `/?page=${n}`;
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
                {data.loggedIn ? (
                  <Tab href='/?feed=following' active={feed === 'following'}>
                    Your Feed
                  </Tab>
                ) : null}
                <Tab href='/' active={feed === 'global'}>
                  Global Feed
                </Tab>
                {feed === 'tag' && tag ? (
                  <Tab href={tagHref(tag)} active>
                    <i className='ion-pound' /> {tag}
                  </Tab>
                ) : null}
              </ul>
            </div>
            <ArticleList
              articles={data.articles}
              articlesCount={data.articlesCount}
              page={data.page}
              pageHref={pageHref}
              redirectTo={data.url}
              empty={
                feed === 'following' ? (
                  <div className='article-preview empty-feed-message'>
                    Your feed is empty. Follow some authors, or browse the <a href='/'>Global Feed</a>.
                  </div>
                ) : undefined
              }
            />
          </div>
          <div className='col-md-3'>
            <div className='sidebar'>
              <p>Popular Tags</p>
              <div className='tag-list'>
                {data.tags.map((name) => (
                  <a key={name} href={tagHref(name)} className='tag-pill tag-default'>
                    {name}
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
