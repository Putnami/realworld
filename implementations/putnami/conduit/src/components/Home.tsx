import type { ArticleDto } from '../lib/types';
import { ArticleList } from './ArticleList';

export interface HomeData {
  feed: 'global' | 'following' | 'tag';
  tag?: string;
  page: number;
  pageSize: number;
  articles: ArticleDto[];
  articlesCount: number;
  tags: string[];
  signedIn: boolean;
}

export function Home({ data }: { data: HomeData }) {
  const base =
    data.feed === 'following'
      ? '/?feed=following'
      : data.feed === 'tag'
        ? `/tag/${encodeURIComponent(data.tag ?? '')}`
        : '/';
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
                    <a className={`nav-link${data.feed === 'following' ? ' active' : ''}`} href='/?feed=following'>
                      Your Feed
                    </a>
                  </li>
                ) : null}
                <li className='nav-item'>
                  <a className={`nav-link${data.feed === 'global' ? ' active' : ''}`} href='/'>
                    Global Feed
                  </a>
                </li>
                {data.feed === 'tag' ? (
                  <li className='nav-item'>
                    <a className='nav-link active' href={base}>
                      <i className='ion-pound' /> {data.tag}
                    </a>
                  </li>
                ) : null}
              </ul>
            </div>
            <ArticleList
              articles={data.articles}
              articlesCount={data.articlesCount}
              page={data.page}
              pageSize={data.pageSize}
              base={base}
              signedIn={data.signedIn}
              empty={
                data.feed === 'following' ? (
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
