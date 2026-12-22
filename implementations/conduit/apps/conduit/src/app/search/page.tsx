import { Form, Link, page, useLoaderData } from '@putnami/web';
import { ArticleList } from '../../components/ArticleList';
import type { SearchData } from '../../web/pages';

function searchHref(q: string, sort: SearchData['sort'], page = 1): string {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  params.set('sort', sort);
  if (page > 1) params.set('page', String(page));
  return `/search?${params}`;
}

export default page().render(function SearchPage() {
  const data = useLoaderData<SearchData>();
  const { q, sort } = data;
  const hrefOf = (n: number) => searchHref(q, sort, n);
  return (
    <div className='home-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-9'>
            <Form method='get' action='/search'>
              <fieldset className='form-group'>
                {/* The key gives the input the text of the address after each navigation. */}
                <input
                  key={q}
                  type='search'
                  className='form-control'
                  name='q'
                  placeholder='Search articles'
                  aria-label='Search articles'
                  defaultValue={q}
                  data-testid='search-input'
                />
              </fieldset>
              <button type='submit' className='btn btn-primary' data-testid='search-submit'>
                Search
              </button>
            </Form>
            <div className='feed-toggle'>
              <ul className='nav nav-pills outline-active'>
                <li className='nav-item'>
                  <Link
                    className={`nav-link${sort === 'recent' ? ' active' : ''}`}
                    to={searchHref(q, 'recent')}
                    data-testid='sort-recent'
                  >
                    Most Recent
                  </Link>
                </li>
                <li className='nav-item'>
                  <Link
                    className={`nav-link${sort === 'popular' ? ' active' : ''}`}
                    to={searchHref(q, 'popular')}
                    data-testid='sort-popular'
                  >
                    Most Popular
                  </Link>
                </li>
              </ul>
            </div>
            {data.articles.length === 0 ? (
              <div className='empty-feed-message' data-testid='search-empty'>
                No articles found.
              </div>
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
