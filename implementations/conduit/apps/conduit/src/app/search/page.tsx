import { Form, Link, page, useLoaderData } from '@putnami/web';
import { ArticleList } from '../../components/ArticleList';
import type { SearchSort } from '../../search';
import type { SearchPageData } from '../../web/pages';

function searchHref(q: string, sort: SearchSort, page = 1): string {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  params.set('sort', sort);
  if (page > 1) params.set('page', String(page));
  return `/search?${params}`;
}

function SortLink({ data, sort, children }: { data: SearchPageData; sort: SearchSort; children: React.ReactNode }) {
  return (
    <li className='nav-item'>
      <Link
        className={`nav-link${data.sort === sort ? ' active' : ''}`}
        to={searchHref(data.q, sort)}
        data-testid={`sort-${sort}`}
      >
        {children}
      </Link>
    </li>
  );
}

export default page().render(function SearchPage() {
  const data = useLoaderData<SearchPageData>();
  const hrefOf = (n: number) => searchHref(data.q, data.sort, n);
  return (
    <div className='home-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-9'>
            <Form method='get' action='/search'>
              <fieldset className='form-group'>
                {/* The key gives the input the text of the address again after a client navigation. */}
                <input
                  key={data.q}
                  className='form-control form-control-lg'
                  type='text'
                  name='q'
                  placeholder='Search articles'
                  aria-label='Search articles'
                  defaultValue={data.q}
                  data-testid='search-input'
                />
              </fieldset>
              <button type='submit' className='btn btn-primary' data-testid='search-submit'>
                Search
              </button>
            </Form>
            <div className='feed-toggle'>
              <ul className='nav nav-pills outline-active'>
                <SortLink data={data} sort='recent'>
                  Most Recent
                </SortLink>
                <SortLink data={data} sort='popular'>
                  Most Popular
                </SortLink>
              </ul>
            </div>
            {data.articlesCount === 0 ? (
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
