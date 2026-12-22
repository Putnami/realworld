import { Link, page, useLoaderData } from '@putnami/web';
import { ArticleList } from '../../components/ArticleList';
import type { SearchData } from './loader';

export default page().render(function SearchPage() {
  const data = useLoaderData<SearchData>();
  const hrefOf = (n: number, sort = data.sort) => {
    const params = new URLSearchParams();
    if (data.q) params.set('q', data.q);
    if (sort === 'popular') params.set('sort', sort);
    if (n > 1) params.set('page', String(n));
    const query = params.toString();
    return query ? `/search?${query}` : '/search';
  };
  const tab = (sort: 'recent' | 'popular', label: string) => (
    <li className='nav-item'>
      <Link
        className={`nav-link${data.sort === sort ? ' active' : ''}`}
        data-testid={`sort-${sort}`}
        to={sort === 'recent' ? `${hrefOf(1, sort)}${data.q ? '&' : '?'}sort=recent` : hrefOf(1, sort)}
      >
        {label}
      </Link>
    </li>
  );
  return (
    <div className='home-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-9'>
            <form method='get' action='/search'>
              <fieldset className='form-group'>
                <input
                  key={data.q}
                  className='form-control form-control-lg'
                  type='text'
                  name='q'
                  data-testid='search-input'
                  placeholder='Search articles'
                  defaultValue={data.q}
                />
              </fieldset>
              <button type='submit' className='btn btn-primary' data-testid='search-submit'>
                Search
              </button>
            </form>
            <div className='feed-toggle'>
              <ul className='nav nav-pills outline-active'>
                {tab('recent', 'Most recent')}
                {tab('popular', 'Most popular')}
              </ul>
            </div>
            {data.articlesCount === 0 ? (
              <div data-testid='search-empty'>No articles found.</div>
            ) : (
              <ArticleList
                articles={data.articles}
                articlesCount={data.articlesCount}
                page={data.page}
                hrefOf={hrefOf}
                here={hrefOf(data.page)}
                signedIn={data.signedIn}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
