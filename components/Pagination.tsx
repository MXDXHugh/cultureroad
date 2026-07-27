import Link from "next/link";
import type { Dictionary } from "@/lib/i18n";

export function Pagination({
  current,
  count,
  query,
  dictionary,
}: {
  current: number;
  count: number;
  query: Record<string, string>;
  dictionary: Dictionary;
}) {
  if (count <= 1) return null;
  const pages = Array.from({ length: count }, (_, index) => index + 1).filter(
    (page) => page === 1 || page === count || Math.abs(page - current) <= 1,
  );

  const href = (page: number) => {
    const params = new URLSearchParams(query);
    params.set("page", String(page));
    return `/jobs?${params.toString()}`;
  };

  return (
    <nav className="pagination" aria-label="Pagination">
      {current > 1 && (
        <Link href={href(current - 1)} aria-label={dictionary.common.previous}>
          ←
        </Link>
      )}
      {pages.map((page, index) => {
        const previous = pages[index - 1];
        return (
          <span className="pagination-group" key={page}>
            {previous && page - previous > 1 && <span aria-hidden="true">…</span>}
            <Link
              href={href(page)}
              aria-current={page === current ? "page" : undefined}
              aria-label={`${dictionary.common.page} ${page}`}
            >
              {page}
            </Link>
          </span>
        );
      })}
      {current < count && (
        <Link href={href(current + 1)} aria-label={dictionary.common.next}>
          →
        </Link>
      )}
    </nav>
  );
}
