import { and, eq, exists, inArray, sql, type SQL } from "drizzle-orm";
import type { Db } from "../../../db/client.ts";
import {
  articles,
  articleTags,
  favorites,
  tags,
  users,
} from "../../../db/schema.ts";
import {
  followingOf,
  type Profile,
} from "../../profiles/repositories/profiles.ts";

export type { Db };

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** 記事として返す項目。favorited と author.following は見ている人から見た値。 */
export interface Article {
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: string[];
  createdAt: Date;
  updatedAt: Date;
  favorited: boolean;
  favoritesCount: number;
  author: Profile;
}

/** 更新と削除の前に引く、記事を指す項目 */
export interface ArticleRef {
  id: number;
  authorId: number;
  title: string;
}

/** 記事の本文の項目。slug は作成のときと、タイトルを変えたときに作る。 */
export interface ArticleFields {
  slug: string;
  title: string;
  description: string;
  body: string;
}

/** slug で記事を引く。なければ null。 */
export async function findArticleRef(
  db: Db,
  slug: string,
): Promise<ArticleRef | null> {
  const [row] = await db
    .select({
      id: articles.id,
      authorId: articles.authorId,
      title: articles.title,
    })
    .from(articles)
    .where(eq(articles.slug, slug));
  return row ?? null;
}

/** ID で記事を引く。viewerId が null（ログインしていない）なら favorited と author.following は false。なければ null。 */
export async function findArticle(
  db: Db,
  id: number,
  viewerId: number | null,
): Promise<Article | null> {
  const [row] = await db
    .select({
      slug: articles.slug,
      title: articles.title,
      description: articles.description,
      body: articles.body,
      tagList: sql<string[]>`coalesce((
        select array_agg(${tags.name} order by ${articleTags.position})
        from ${articleTags} inner join ${tags} on ${tags.id} = ${articleTags.tagId}
        where ${articleTags.articleId} = ${articles.id}
      ), '{}')`,
      createdAt: articles.createdAt,
      updatedAt: articles.updatedAt,
      favorited: favoritedBy(db, viewerId),
      favoritesCount: sql<number>`(
        select count(*)::int from ${favorites} where ${favorites.articleId} = ${articles.id}
      )`,
      author: {
        username: users.username,
        bio: users.bio,
        following: followingOf(db, viewerId, users.id),
      },
    })
    .from(articles)
    .innerJoin(users, eq(users.id, articles.authorId))
    .where(eq(articles.id, id));
  return row ?? null;
}

function favoritedBy(db: Db, viewerId: number | null): SQL<boolean> {
  if (viewerId === null) return sql<boolean>`false`;
  return sql<boolean>`${exists(
    db
      .select({ one: sql`1` })
      .from(favorites)
      .where(
        and(
          eq(favorites.userId, viewerId),
          eq(favorites.articleId, articles.id),
        ),
      ),
  )}`;
}

/** 記事を作り、タグを tagList の順に付ける。1つのトランザクションで行う。作った記事のIDを返す。 */
export async function insertArticle(
  db: Db,
  authorId: number,
  fields: ArticleFields,
  tagList: readonly string[],
): Promise<number> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(articles)
      .values({ ...fields, authorId })
      .returning({ id: articles.id });
    await replaceTags(tx, row!.id, tagList);
    return row!.id;
  });
}

/**
 * 記事の項目を、渡したものだけ更新し、updatedAt を進める。tagList を渡したら、タグをその順で丸ごと置き換える。
 * 1つのトランザクションで行い、記事の行のロックで同じ記事への更新を順に流す。記事がなければ false を返す。
 */
export async function updateArticle(
  db: Db,
  id: number,
  changes: Partial<ArticleFields>,
  tagList: readonly string[] | undefined,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const updated = await tx
      .update(articles)
      .set({ ...changes, updatedAt: sql`now()` })
      .where(eq(articles.id, id))
      .returning({ id: articles.id });
    if (updated.length === 0) return false;
    if (tagList !== undefined) await replaceTags(tx, id, tagList);
    return true;
  });
}

/** 記事を消す。タグの付け替えの行、お気に入り、コメントは DB の削除の連鎖で消える。タグそのものは残す。 */
export async function deleteArticle(db: Db, id: number): Promise<void> {
  await db.delete(articles).where(eq(articles.id, id));
}

// 記事のタグを tagList の順に付け直す。tagList に同じ名前を入れない
async function replaceTags(
  tx: Tx,
  articleId: number,
  tagList: readonly string[],
): Promise<void> {
  await tx.delete(articleTags).where(eq(articleTags.articleId, articleId));
  if (tagList.length === 0) return;
  // 同じタグを同時に作るトランザクションどうしが、互いの行を待ち合って止まらないように、名前の順に作る
  await tx
    .insert(tags)
    .values([...tagList].sort().map((name) => ({ name })))
    .onConflictDoNothing();
  const rows = await tx
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .where(inArray(tags.name, [...tagList]));
  const idByName = new Map(rows.map((row) => [row.name, row.id]));
  await tx.insert(articleTags).values(
    tagList.map((name, position) => ({
      articleId,
      tagId: idByName.get(name)!,
      position,
    })),
  );
}
