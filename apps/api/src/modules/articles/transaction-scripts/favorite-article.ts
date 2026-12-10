import { NotFoundError } from "../../../shared/errors.ts";
import {
  findArticleRefForKeyShare,
  insertFavorite,
  type Article,
  type Db,
} from "../repositories/articles.ts";
import { loadArticle } from "./get-article.ts";

/**
 * userId のユーザーが slug の記事をお気に入りにし、そのあとの記事を返す。すでにお気に入りにしていても同じ結果にする。
 * 記事を消すのと重なったら、消すのを待つか、消えたあとなら 404 にする。
 */
export async function favoriteArticle(
  db: Db,
  userId: number,
  slug: string,
): Promise<Article> {
  return db.transaction(async (tx) => {
    const article = await findArticleRefForKeyShare(tx, slug);
    if (article === null) throw new NotFoundError("article");
    await insertFavorite(tx, userId, article.id);
    return loadArticle(tx, article.id, userId);
  });
}
