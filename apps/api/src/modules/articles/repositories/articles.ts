import {
  and,
  count,
  desc,
  eq,
  exists,
  inArray,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db, Queryable } from "../../../db/client.ts";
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

export type { Db, Queryable };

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
  db: Queryable,
  slug: string,
): Promise<ArticleRef | null> {
  const [row] = await selectArticleRef(db, slug);
  return row ?? null;
}

/**
 * slug で記事を引き、呼ぶ側のトランザクションが終わるまで、記事を消させない（FOR KEY SHARE）。なければ null。
 * 記事を消す途中なら、その終わりを待ち、消えていれば null を返す。
 */
export async function findArticleRefForKeyShare(
  db: Queryable,
  slug: string,
): Promise<ArticleRef | null> {
  const [row] = await selectArticleRef(db, slug).for("key share");
  return row ?? null;
}

function selectArticleRef(db: Queryable, slug: string) {
  return db
    .select({
      id: articles.id,
      authorId: articles.authorId,
      title: articles.title,
    })
    .from(articles)
    .where(eq(articles.slug, slug));
}

/** 一覧で返す記事の項目。記事から body を除いたもの。 */
export type ArticleSummary = Omit<Article, "body">;

/** 記事の一覧の絞り込み。指定したものすべてに合う記事を返す。 */
export interface ArticleFilter {
  /** このタグ名を持つ記事 */
  tag?: string;
  /** このユーザー名の人が書いた記事 */
  author?: string;
  /** このユーザー名の人がお気に入りにした記事 */
  favorited?: string;
  /** このIDの人がフォローしている人の記事（フィード） */
  followedBy?: number;
}

// body を除いた記事の項目。favorited と author.following は viewerId の人から見た値。記事ごとにクエリを投げず、相関サブクエリで1本の SELECT にまとめる
function summaryColumns(db: Queryable, viewerId: number | null) {
  return {
    slug: articles.slug,
    title: articles.title,
    description: articles.description,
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
  };
}

/** ID で記事を引く。viewerId が null（ログインしていない）なら favorited と author.following は false。なければ null。 */
export async function findArticle(
  db: Queryable,
  id: number,
  viewerId: number | null,
): Promise<Article | null> {
  const [row] = await db
    .select({ ...summaryColumns(db, viewerId), body: articles.body })
    .from(articles)
    .innerJoin(users, eq(users.id, articles.authorId))
    .where(eq(articles.id, id));
  return row ?? null;
}

/**
 * filter に合う記事を、作成の新しい順（同じ時刻なら ID の大きい順）に、offset 件読み飛ばして limit 件まで返す。
 * articlesCount は、ページングの前の、filter に合う件数。記事の件数によらず、クエリは2本。
 */
export async function listArticles(
  db: Queryable,
  viewerId: number | null,
  filter: ArticleFilter,
  page: { limit: number; offset: number },
): Promise<{ articles: ArticleSummary[]; articlesCount: number }> {
  const where = and(...conditionsOf(db, filter));
  const [rows, [counted]] = await Promise.all([
    db
      .select(summaryColumns(db, viewerId))
      .from(articles)
      .innerJoin(users, eq(users.id, articles.authorId))
      .where(where)
      .orderBy(desc(articles.createdAt), desc(articles.id))
      .limit(page.limit)
      .offset(page.offset),
    db
      .select({ count: count() })
      .from(articles)
      .innerJoin(users, eq(users.id, articles.authorId))
      .where(where),
  ]);
  return { articles: rows, articlesCount: counted!.count };
}

const favoritingUsers = alias(users, "favoriting_users");

function conditionsOf(db: Queryable, filter: ArticleFilter): SQL[] {
  const conditions: SQL[] = [];
  if (filter.author !== undefined) {
    conditions.push(eq(users.username, filter.author));
  }
  if (filter.tag !== undefined) {
    conditions.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(articleTags)
          .innerJoin(tags, eq(tags.id, articleTags.tagId))
          .where(
            and(
              eq(articleTags.articleId, articles.id),
              eq(tags.name, filter.tag),
            ),
          ),
      ),
    );
  }
  if (filter.favorited !== undefined) {
    conditions.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(favorites)
          .innerJoin(favoritingUsers, eq(favoritingUsers.id, favorites.userId))
          .where(
            and(
              eq(favorites.articleId, articles.id),
              eq(favoritingUsers.username, filter.favorited),
            ),
          ),
      ),
    );
  }
  if (filter.followedBy !== undefined) {
    conditions.push(followingOf(db, filter.followedBy, articles.authorId));
  }
  return conditions;
}

function favoritedBy(db: Queryable, viewerId: number | null): SQL<boolean> {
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

/** 記事を作り、タグを tagList の順に付ける。作った記事のIDを返す。呼ぶ側のトランザクションの中で呼ぶ。 */
export async function insertArticle(
  db: Queryable,
  authorId: number,
  fields: ArticleFields,
  tagList: readonly string[],
): Promise<number> {
  const [row] = await db
    .insert(articles)
    .values({ ...fields, authorId })
    .returning({ id: articles.id });
  await replaceTags(db, row!.id, tagList);
  return row!.id;
}

/**
 * 記事の項目を、渡したものだけ更新し、updatedAt を進める。tagList を渡したら、タグをその順で丸ごと置き換える。
 * 記事がなければ false を返す。呼ぶ側のトランザクションの中で呼ぶ。記事の行のロックで、同じ記事への更新を順に流す。
 */
export async function updateArticle(
  db: Queryable,
  id: number,
  changes: Partial<ArticleFields>,
  tagList: readonly string[] | undefined,
): Promise<boolean> {
  const updated = await db
    .update(articles)
    .set({ ...changes, updatedAt: sql`now()` })
    .where(eq(articles.id, id))
    .returning({ id: articles.id });
  if (updated.length === 0) return false;
  if (tagList !== undefined) await replaceTags(db, id, tagList);
  return true;
}

/** 記事を消す。タグの付け替えの行、お気に入り、コメントは DB の削除の連鎖で消える。タグそのものは残す。 */
export async function deleteArticle(db: Queryable, id: number): Promise<void> {
  await db.delete(articles).where(eq(articles.id, id));
}

/** お気に入りの行を作る。すでにあれば何もしない。 */
export async function insertFavorite(
  db: Queryable,
  userId: number,
  articleId: number,
): Promise<void> {
  await db
    .insert(favorites)
    .values({ userId, articleId })
    .onConflictDoNothing();
}

/** お気に入りの行を消す。なければ何もしない。 */
export async function deleteFavorite(
  db: Queryable,
  userId: number,
  articleId: number,
): Promise<void> {
  await db
    .delete(favorites)
    .where(
      and(eq(favorites.userId, userId), eq(favorites.articleId, articleId)),
    );
}

// 記事のタグを tagList の順に付け直す。tagList に同じ名前を入れない
async function replaceTags(
  db: Queryable,
  articleId: number,
  tagList: readonly string[],
): Promise<void> {
  await db.delete(articleTags).where(eq(articleTags.articleId, articleId));
  if (tagList.length === 0) return;
  // 同じタグを同時に作るトランザクションどうしが、互いの行を待ち合って止まらないように、名前の順に作る
  await db
    .insert(tags)
    .values([...tagList].sort().map((name) => ({ name })))
    .onConflictDoNothing();
  const rows = await db
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .where(inArray(tags.name, [...tagList]));
  const idByName = new Map(rows.map((row) => [row.name, row.id]));
  await db.insert(articleTags).values(
    tagList.map((name, position) => ({
      articleId,
      tagId: idByName.get(name)!,
      position,
    })),
  );
}
