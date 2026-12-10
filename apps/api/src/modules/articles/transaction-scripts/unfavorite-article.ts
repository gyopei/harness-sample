import { NotFoundError } from "../../../shared/errors.ts";
import {
  deleteFavorite,
  findArticleRef,
  type Article,
  type Db,
} from "../repositories/articles.ts";
import { loadArticle } from "./get-article.ts";

/** userId のユーザーが slug の記事のお気に入りを解除し、そのあとの記事を返す。お気に入りにしていなくても同じ結果にする。 */
export async function unfavoriteArticle(
  db: Db,
  userId: number,
  slug: string,
): Promise<Article> {
  const article = await findArticleRef(db, slug);
  if (article === null) throw new NotFoundError("article");
  await deleteFavorite(db, userId, article.id);
  return loadArticle(db, article.id, userId);
}
