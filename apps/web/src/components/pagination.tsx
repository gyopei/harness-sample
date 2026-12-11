import { Link } from "@tanstack/react-router";

/** 現在のページの active は li に付けるので、Link が URL から足す active は使わない。 */
const noLinkActive = {};

/**
 * 今の URL のクエリの page だけを変えるページの一覧。ほかのクエリ（feed など）は残す。
 * 1ページしかなければ何も出さない。1ページ目へのリンクは page を省く。
 */
export function Pagination({
  pageCount,
  current,
}: {
  pageCount: number;
  current: number;
}) {
  if (pageCount <= 1) return null;
  return (
    <ul className="pagination">
      {Array.from({ length: pageCount }, (_, i) => i + 1).map((page) => (
        <li
          key={page}
          className={page === current ? "page-item active" : "page-item"}
        >
          <Link
            className="page-link"
            activeProps={noLinkActive}
            to="."
            search={(prev: Record<string, unknown>) => ({
              ...prev,
              page: page === 1 ? undefined : page,
            })}
          >
            {page}
          </Link>
        </li>
      ))}
    </ul>
  );
}
