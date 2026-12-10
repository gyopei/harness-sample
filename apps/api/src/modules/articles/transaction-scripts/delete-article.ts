import { ForbiddenError, NotFoundError } from "../../../shared/errors.ts";
import { canChangeArticle } from "../domain/authorization.ts";
import {
  deleteArticle as deleteArticleRow,
  findArticleRef,
  type Db,
} from "../repositories/articles.ts";

/** userId のユーザーが slug の記事を消す。著者でなければ 403 にする。 */
export async function deleteArticle(
  db: Db,
  userId: number,
  slug: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    const article = await findArticleRef(tx, slug);
    if (article === null) throw new NotFoundError("article");
    if (!canChangeArticle(userId, article.authorId)) {
      throw new ForbiddenError("article");
    }
    await deleteArticleRow(tx, article.id);
  });
}
