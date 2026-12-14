import {
  queryOptions,
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  createArticle,
  createArticleFavorite,
  deleteArticle,
  deleteArticleFavorite,
  getArticle,
  getArticles,
  getArticlesFeed,
  updateArticle,
  type Article,
  type GetArticlesFeedParams,
  type GetArticlesParams,
  type MultipleArticlesResponseResponse,
  type MultipleArticlesResponseResponseArticlesItem,
  type NewArticle,
  type Profile,
  type SingleArticleResponseResponse,
  type UpdateArticle,
} from "../api/client/generated/endpoints.ts";
export type { Article } from "../api/client/generated/endpoints.ts";
export { ApiError } from "../api/client/api-fetch.ts";

/** 記事の一覧の1件。記事の詳細と違い、本文を持たない。 */
export type ArticleListItem = MultipleArticlesResponseResponseArticlesItem;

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

/**
 * キャッシュにある記事の詳細と一覧（Your Feed を含む）のすべての記事に update を当てる。
 * キャッシュにないものは作らない。
 */
function updateCachedArticles(
  queryClient: QueryClient,
  update: <T extends ArticleListItem>(article: T) => T,
): void {
  queryClient.setQueriesData<SingleArticleResponseResponse>(
    { queryKey: ["articles", "detail"] },
    (old) => old && { article: update(old.article) },
  );
  for (const kind of ["list", "feed"]) {
    queryClient.setQueriesData<MultipleArticlesResponseResponse>(
      { queryKey: ["articles", kind] },
      (old) => old && { ...old, articles: old.articles.map(update) },
    );
  }
}

/** お気に入りの API が返した記事で、キャッシュにある同じ記事のお気に入りの状態を書き換える。 */
export function setArticleInCache(
  queryClient: QueryClient,
  article: Article,
): void {
  updateCachedArticles(queryClient, (cached) =>
    cached.slug === article.slug
      ? {
          ...cached,
          favorited: article.favorited,
          favoritesCount: article.favoritesCount,
        }
      : cached,
  );
}

/** フォローの API が返したプロフィールで、キャッシュにあるその人の記事の著者を書き換える。 */
export function setAuthorInCache(
  queryClient: QueryClient,
  author: Profile,
): void {
  updateCachedArticles(queryClient, (cached) =>
    cached.author.username === author.username ? { ...cached, author } : cached,
  );
}

/**
 * article のお気に入りを切り替え、API が返した記事でキャッシュを書き換える。
 * 楽観的な更新はしない。
 */
export function useToggleFavorite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ slug, favorited }: { slug: string; favorited: boolean }) =>
      favorited ? deleteArticleFavorite(slug) : createArticleFavorite(slug),
    onSuccess: ({ article }) => setArticleInCache(queryClient, article),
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
