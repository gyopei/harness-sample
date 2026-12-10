import { NotFoundError } from "../../../shared/errors.ts";
import {
  findArticleRef,
  insertFavorite,
  type Article,
  type Db,
} from "../repositories/articles.ts";
import { loadArticle } from "./get-article.ts";

/** userId のユーザーが slug の記事をお気に入りにし、そのあとの記事を返す。すでにお気に入りにしていても同じ結果にする。 */
export async function favoriteArticle(
  db: Db,
  userId: number,
  slug: string,
): Promise<Article> {
  const article = await findArticleRef(db, slug);
  if (article === null) throw new NotFoundError("article");
  await insertFavorite(db, userId, article.id);
  return loadArticle(db, article.id, userId);
}
