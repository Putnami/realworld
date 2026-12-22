import { Link } from '@putnami/web';

/** The links to the pages of a list, when it has more than one. */
export function Pagination({ pages, page, hrefOf }: { pages: number; page: number; hrefOf: (page: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav>
      <ul className='pagination'>
        {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
          <li key={n} className={`page-item${n === page ? ' active' : ''}`}>
            <Link className='page-link' to={hrefOf(n)}>
              {n}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
