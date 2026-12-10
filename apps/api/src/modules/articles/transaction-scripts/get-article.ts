import { NotFoundError } from "../../../shared/errors.ts";
import {
  findArticle,
  findArticleRef,
  type Article,
  type Db,
  type Queryable,
} from "../repositories/articles.ts";

/** slug の記事を、viewerId の人から見た favorited と author.following とともに返す。 */
export async function getArticle(
  db: Db,
  slug: string,
  viewerId: number | null,
): Promise<Article> {
  const ref = await findArticleRef(db, slug);
  if (ref === null) throw new NotFoundError("article");
  return loadArticle(db, ref.id, viewerId);
}

/** ID で記事を引く。引けなければ、操作の途中で記事が消えたので 404 にする。 */
export async function loadArticle(
  db: Queryable,
  id: number,
  viewerId: number | null,
): Promise<Article> {
  const article = await findArticle(db, id, viewerId);
  if (article === null) throw new NotFoundError("article");
  return article;
}
