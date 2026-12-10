import { randomBytes } from "node:crypto";
import { slugFromTitle, slugRandomBytes } from "../domain/slug.ts";
import { uniqueTags } from "../domain/tags.ts";
import {
  insertArticle,
  type Article,
  type Db,
} from "../repositories/articles.ts";
import { loadArticle } from "./get-article.ts";

/** authorId のユーザーの記事を作り、作った記事を返す。 */
export async function createArticle(
  db: Db,
  authorId: number,
  input: {
    title: string;
    description: string;
    body: string;
    tagList?: string[];
  },
): Promise<Article> {
  const { tagList = [], ...fields } = input;
  const slug = slugFromTitle(fields.title, randomBytes(slugRandomBytes));
  const id = await insertArticle(
    db,
    authorId,
    { ...fields, slug },
    uniqueTags(tagList),
  );
  return loadArticle(db, id, authorId);
}
