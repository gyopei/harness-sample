import { listUsedTagNames, type Db } from "../repositories/tags.ts";

/** 記事で使われているタグの名前の一覧を返す。 */
export async function listTags(db: Db): Promise<string[]> {
  return listUsedTagNames(db);
}
