import { count, desc, eq, sql } from "drizzle-orm";
import type { Db, Queryable } from "../../../db/client.ts";
import { articleTags, tags } from "../../../db/schema.ts";

export type { Db, Queryable };

/**
 * 1件以上の記事で使われているタグの名前を、使われている記事の数が多い順に返す。数が同じなら名前の文字コードの順にする。
 * 使われていないタグの行は残っているが、返さない。
 */
export async function listUsedTagNames(db: Queryable): Promise<string[]> {
  const rows = await db
    .select({ name: tags.name })
    .from(tags)
    .innerJoin(articleTags, eq(articleTags.tagId, tags.id))
    .groupBy(tags.id)
    .orderBy(desc(count()), sql`${tags.name} collate "C"`);
  return rows.map((row) => row.name);
}
