import { randomBytes } from "node:crypto";
import { ForbiddenError, NotFoundError } from "../../../shared/errors.ts";
import { canChangeArticle } from "../domain/authorization.ts";
import { slugFromTitle, slugRandomBytes } from "../domain/slug.ts";
import { uniqueTags } from "../domain/tags.ts";
import {
  findArticleRef,
  updateArticle as updateArticleRow,
  type Article,
  type Db,
} from "../repositories/articles.ts";
import { loadArticle } from "./get-article.ts";

/** userId のユーザーが slug の記事を、渡された項目だけ更新し、更新後の記事を返す。著者でなければ 403 にする。タイトルが変わったら slug を作り直す。 */
export async function updateArticle(
  db: Db,
  userId: number,
  slug: string,
  changes: {
    title?: string;
    description?: string;
    body?: string;
    tagList?: string[];
  },
): Promise<Article> {
  return db.transaction(async (tx) => {
    const article = await findArticleRef(tx, slug);
    if (article === null) throw new NotFoundError("article");
    if (!canChangeArticle(userId, article.authorId)) {
      throw new ForbiddenError("article");
    }
    const { tagList, ...fields } = changes;
    const newSlug =
      fields.title !== undefined && fields.title !== article.title
        ? slugFromTitle(fields.title, randomBytes(slugRandomBytes))
        : undefined;
    await updateArticleRow(
      tx,
      article.id,
      newSlug === undefined ? fields : { ...fields, slug: newSlug },
      tagList === undefined ? undefined : uniqueTags(tagList),
    );
    return loadArticle(tx, article.id, userId);
  });
}
