import { queryOptions } from "@tanstack/react-query";
import {
  getArticles,
  getArticlesFeed,
  type GetArticlesFeedParams,
  type GetArticlesParams,
} from "../api/client/generated/endpoints.ts";

/** 全体の記事の一覧（GET /api/articles）。 */
export function articlesQuery(params: GetArticlesParams) {
  return queryOptions({
    queryKey: ["articles", "list", params],
    queryFn: () => getArticles(params),
  });
}

/** フォロー中の人の記事の一覧（GET /api/articles/feed）。ログインが要る。 */
export function feedQuery(params: GetArticlesFeedParams) {
  return queryOptions({
    queryKey: ["articles", "feed", params],
    queryFn: () => getArticlesFeed(params),
  });
}
