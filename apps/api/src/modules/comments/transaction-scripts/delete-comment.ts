import { ForbiddenError, NotFoundError } from "../../../shared/errors.ts";
import { findArticleRef } from "../../articles/repositories/articles.ts";
import { canDeleteComment } from "../domain/authorization.ts";
import {
  deleteComment as deleteCommentRow,
  findCommentRef,
  type Db,
} from "../repositories/comments.ts";

/** userId のユーザーが、slug の記事に付いた ID が id のコメントを消す。投稿者でなければ 403 にする。 */
export async function deleteComment(
  db: Db,
  userId: number,
  slug: string,
  id: number,
): Promise<void> {
  await db.transaction(async (tx) => {
    const article = await findArticleRef(tx, slug);
    if (article === null) throw new NotFoundError("article");
    const comment = await findCommentRef(tx, article.id, id);
    if (comment === null) throw new NotFoundError("comment");
    if (!canDeleteComment(userId, comment.authorId)) {
      throw new ForbiddenError("comment");
    }
    await deleteCommentRow(tx, comment.id);
  });
}
