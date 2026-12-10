import { and, eq, exists, sql, type SQL, type SQLWrapper } from "drizzle-orm";
import type { Db, Queryable } from "../../../db/client.ts";
import { follows, users } from "../../../db/schema.ts";

export type { Db, Queryable };

/** プロフィールとして返す項目。following は見ている人がフォローしているか。 */
export interface Profile {
  username: string;
  bio: string | null;
  following: boolean;
}

/** username でユーザーのIDを引く。大文字と小文字を区別する。なければ null。 */
export async function findUserIdByUsername(
  db: Queryable,
  username: string,
): Promise<number | null> {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, username));
  return row?.id ?? null;
}

/**
 * viewerId の人が followeeId の人をフォローしているかを表す SQL の式。viewerId が null（ログインしていない）なら false。
 * プロフィールの following と記事の author.following は、この定義で出す。
 */
export function followingOf(
  db: Queryable,
  viewerId: number | null,
  followeeId: SQLWrapper,
): SQL<boolean> {
  if (viewerId === null) return sql<boolean>`false`;
  return sql<boolean>`${exists(
    db
      .select({ one: sql`1` })
      .from(follows)
      .where(
        and(
          eq(follows.followerId, viewerId),
          eq(follows.followeeId, followeeId),
        ),
      ),
  )}`;
}

/** ID でプロフィールを引く。viewerId が null（ログインしていない）なら following は false。なければ null。 */
export async function findProfile(
  db: Queryable,
  userId: number,
  viewerId: number | null,
): Promise<Profile | null> {
  const [row] = await db
    .select({
      username: users.username,
      bio: users.bio,
      following: followingOf(db, viewerId, users.id),
    })
    .from(users)
    .where(eq(users.id, userId));
  return row ?? null;
}

/** フォローの行を作る。すでにあれば何もしない。 */
export async function insertFollow(
  db: Queryable,
  followerId: number,
  followeeId: number,
): Promise<void> {
  await db
    .insert(follows)
    .values({ followerId, followeeId })
    .onConflictDoNothing();
}

/** フォローの行を消す。なければ何もしない。 */
export async function deleteFollow(
  db: Queryable,
  followerId: number,
  followeeId: number,
): Promise<void> {
  await db
    .delete(follows)
    .where(
      and(
        eq(follows.followerId, followerId),
        eq(follows.followeeId, followeeId),
      ),
    );
}
