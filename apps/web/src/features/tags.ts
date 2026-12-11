import { queryOptions } from "@tanstack/react-query";
import { getTags } from "../api/client/generated/endpoints.ts";

/** 記事で使われているタグの一覧（GET /api/tags）。多く使われている順。 */
export const tagsQuery = queryOptions({
  queryKey: ["tags"],
  queryFn: () => getTags(),
});
