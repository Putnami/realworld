import { Link } from '@putnami/web';

interface PaginationProps {
  page: number;
  pages: number;
  /** The URL of a page of this list. */
  hrefOf: (page: number) => string;
}

/** The links to the pages of a list, when it has more than one. */
export function Pagination({ page, pages, hrefOf }: PaginationProps) {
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
