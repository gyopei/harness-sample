/** 一覧の1ページの件数。 */
export const articlesPerPage = 10;

/** `/` のクエリ。feed がなければ Global Feed、page がなければ1ページ目。 */
export interface FeedSearch {
  feed?: "following";
  page?: number;
}

/** `/tag/:tag` とプロフィールのクエリ。page がなければ1ページ目。 */
export interface PageSearch {
  page?: number;
}

/** `/` のクエリを検証する。不正な値と知らないキーは落とす。 */
export function validateFeedSearch(
  search: Record<string, unknown>,
): FeedSearch {
  const result: FeedSearch = {};
  if (search.feed === "following") result.feed = "following";
  const page = pageOf(search.page);
  if (page !== undefined) result.page = page;
  return result;
}

/** `/tag/:tag` とプロフィールのクエリを検証する。不正な値と知らないキーは落とす。 */
export function validatePageSearch(
  search: Record<string, unknown>,
): PageSearch {
  const page = pageOf(search.page);
  return page === undefined ? {} : { page };
}

/** page のページを読むための、API の offset と limit。 */
export function listRange(page: number | undefined): {
  offset: number;
  limit: number;
} {
  return {
    offset: ((page ?? 1) - 1) * articlesPerPage,
    limit: articlesPerPage,
  };
}

/** 全部で articlesCount 件のときのページの数。 */
export function pageCount(articlesCount: number): number {
  return Math.ceil(articlesCount / articlesPerPage);
}

/**
 * 2以上の整数で、読み飛ばす件数が安全な整数に収まるものだけを page にする。
 * 1 は既定のページなので落とし、URL の page を省いた形にそろえる。
 */
function pageOf(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 2) {
    return undefined;
  }
  return Number.isSafeInteger((value - 1) * articlesPerPage)
    ? value
    : undefined;
}
