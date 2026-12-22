import { Link } from '@putnami/web';

/** The page numbers of a list, when it has several. */
export function Pagination({ page, pages, hrefOf }: { page: number; pages: number; hrefOf: (page: number) => string }) {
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
