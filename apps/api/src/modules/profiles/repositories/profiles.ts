import { and, eq, exists, sql } from "drizzle-orm";
import type { Db } from "../../../db/client.ts";
import { follows, users } from "../../../db/schema.ts";

export type { Db };

/** プロフィールとして返す項目。following は見ている人がフォローしているか。 */
export interface Profile {
  username: string;
  bio: string | null;
  following: boolean;
}

/** username でユーザーのIDを引く。大文字と小文字を区別する。なければ null。 */
export async function findUserIdByUsername(
  db: Db,
  username: string,
): Promise<number | null> {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, username));
  return row?.id ?? null;
}

/** ID でプロフィールを引く。viewerId が null（ログインしていない）なら following は false。なければ null。 */
export async function findProfile(
  db: Db,
  userId: number,
  viewerId: number | null,
): Promise<Profile | null> {
  const following =
    viewerId === null
      ? sql<boolean>`false`
      : exists(
          db
            .select({ one: sql`1` })
            .from(follows)
            .where(
              and(
                eq(follows.followerId, viewerId),
                eq(follows.followeeId, users.id),
              ),
            ),
        );
  const [row] = await db
    .select({
      username: users.username,
      bio: users.bio,
      following: sql<boolean>`${following}`,
    })
    .from(users)
    .where(eq(users.id, userId));
  return row ?? null;
}

/** フォローの行を作る。すでにあれば何もしない。 */
export async function insertFollow(
  db: Db,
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
  db: Db,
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
