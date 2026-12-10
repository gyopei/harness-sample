import { randomBytes } from "node:crypto";
import { slugFromTitle, slugRandomBytes } from "../domain/slug.ts";
import { uniqueTags } from "../domain/tags.ts";
import {
  insertArticle,
  type Article,
  type Db,
} from "../repositories/articles.ts";
import { loadArticle } from "./get-article.ts";

/** authorId のユーザーの記事を作り、作った記事を返す。記事とタグは1つのトランザクションで作る。 */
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
  return db.transaction(async (tx) => {
    const id = await insertArticle(
      tx,
      authorId,
      { ...fields, slug },
      uniqueTags(tagList),
    );
    return loadArticle(tx, id, authorId);
  });
}
