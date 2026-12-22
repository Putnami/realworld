import { Link } from '@putnami/web';

interface PaginationProps {
  count: number;
  pageSize: number;
  page: number;
  /** The URL of a page of this list. */
  hrefOf: (page: number) => string;
}

/** The page links of a list, when it has more than one page. */
export function Pagination({ count, pageSize, page, hrefOf }: PaginationProps) {
  const pages = Math.ceil(count / pageSize);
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
