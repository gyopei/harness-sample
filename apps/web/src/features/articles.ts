import {
  queryOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  createArticle,
  deleteArticle,
  getArticle,
  getArticles,
  getArticlesFeed,
  updateArticle,
  type GetArticlesFeedParams,
  type GetArticlesParams,
  type NewArticle,
  type UpdateArticle,
} from "../api/client/generated/endpoints.ts";
export type { Article } from "../api/client/generated/endpoints.ts";
export { ApiError } from "../api/client/api-fetch.ts";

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

/** 記事を作成し、記事の詳細へ移る。成功後に記事の一覧を無効にする。 */
export function useCreateArticle() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: NewArticle) => createArticle({ article: data }),
    onSuccess: ({ article }) => {
      queryClient.invalidateQueries({ queryKey: ["articles"] });
      void navigate({ to: "/article/$slug", params: { slug: article.slug } });
    },
  });
}

/** slug の記事を更新し、記事の詳細へ移る。成功後に記事の一覧と詳細を無効にする。 */
export function useUpdateArticle(slug: string) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateArticle) => updateArticle(slug, { article: data }),
    onSuccess: ({ article }) => {
      queryClient.invalidateQueries({ queryKey: ["articles"] });
      void navigate({ to: "/article/$slug", params: { slug: article.slug } });
    },
  });
}

/** slug の記事を削除し、ホームへ移る。成功後に記事の一覧を無効にする。 */
export function useDeleteArticle(slug: string) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => deleteArticle(slug),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["articles"] });
      void navigate({ to: "/" });
    },
  });
}
