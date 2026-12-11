import { queryOptions } from "@tanstack/react-query";
import { getTags } from "../api/client/generated/endpoints.ts";

/** 記事で使われているタグの一覧（GET /api/tags）。多く使われている順。 */
export const tagsQuery = queryOptions({
  queryKey: ["tags"],
  queryFn: () => getTags(),
});

/** Popular Tags に出す件数。 */
const popularTagsLimit = 20;

/** Popular Tags に出すタグ。GET /api/tags の順のまま、先頭から popularTagsLimit 件。 */
export function popularTags(tags: string[]): string[] {
  return tags.slice(0, popularTagsLimit);
}
