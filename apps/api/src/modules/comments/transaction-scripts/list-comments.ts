import { NotFoundError } from "../../../shared/errors.ts";
import { findArticleRef } from "../../articles/repositories/articles.ts";
import {
  listComments as listCommentRows,
  type Comment,
  type Db,
} from "../repositories/comments.ts";

/** slug の記事のコメントを、viewerId の人から見た author.following とともに返す。 */
export async function listComments(
  db: Db,
  slug: string,
  viewerId: number | null,
): Promise<Comment[]> {
  const article = await findArticleRef(db, slug);
  if (article === null) throw new NotFoundError("article");
  return listCommentRows(db, article.id, viewerId);
}
