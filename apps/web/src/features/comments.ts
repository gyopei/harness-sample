import {
  queryOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createArticleComment,
  deleteArticleComment,
  getArticleComments,
} from "../api/client/generated/endpoints.ts";

export type { Comment } from "../api/client/generated/endpoints.ts";

/** 記事のコメントの一覧（GET /api/articles/{slug}/comments）。新しい順。 */
export function commentsQuery(slug: string) {
  return queryOptions({
    queryKey: ["comments", slug],
    queryFn: () => getArticleComments(slug),
  });
}

/** slug の記事にコメントを投稿し、終わったらコメントの一覧を読み直させる。 */
export function useAddComment(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      createArticleComment(slug, { comment: { body } }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: commentsQuery(slug).queryKey }),
  });
}

/** slug の記事のコメントを削除し、終わったらコメントの一覧を読み直させる。 */
export function useDeleteComment(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteArticleComment(slug, id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: commentsQuery(slug).queryKey }),
  });
}
