import { NotFoundError } from "../../../shared/errors.ts";
import { findArticleRefForKeyShare } from "../../articles/repositories/articles.ts";
import {
  findComment,
  insertComment,
  type Comment,
  type Db,
} from "../repositories/comments.ts";

/**
 * userId のユーザーが slug の記事にコメントを投稿し、作ったコメントを返す。
 * 記事を消すのと重なったら、消すのを待つか、消えたあとなら 404 にする。
 */
export async function addComment(
  db: Db,
  userId: number,
  slug: string,
  body: string,
): Promise<Comment> {
  return db.transaction(async (tx) => {
    const article = await findArticleRefForKeyShare(tx, slug);
    if (article === null) throw new NotFoundError("article");
    const id = await insertComment(tx, article.id, userId, body);
    return (await findComment(tx, id, userId))!;
  });
}
