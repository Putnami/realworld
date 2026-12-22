import { Form, Link, page, useLoaderData } from '@putnami/web';
import { ArticleList } from '../../components/ArticleList';
import type { SearchSort } from '../../search/sort';
import { type SearchPageData, searchHref } from '../../web/search';

function SortLink({ sort, data, children }: { sort: SearchSort; data: SearchPageData; children: React.ReactNode }) {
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
                {/* The key gives the input the text of the address again after each navigation. */}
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
                <SortLink sort='recent' data={data}>
                  Most recent
                </SortLink>
                <SortLink sort='popular' data={data}>
                  Most popular
                </SortLink>
              </ul>
            </div>
            <ArticleList
              articles={data.articles}
              articlesCount={data.articlesCount}
              page={data.page}
              hrefOf={hrefOf}
              here={hrefOf(data.page)}
              signedIn={data.signedIn}
              empty={<span data-testid='search-empty'>No articles found.</span>}
            />
          </div>
        </div>
      </div>
    </div>
  );
});
