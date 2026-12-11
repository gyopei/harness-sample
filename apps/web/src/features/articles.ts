import { queryOptions } from "@tanstack/react-query";
import {
  getArticle,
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

/** 記事1件（GET /api/articles/{slug}）。 */
export function articleQuery(slug: string) {
  return queryOptions({
    queryKey: ["articles", "detail", slug],
    queryFn: () => getArticle(slug),
  });
}
