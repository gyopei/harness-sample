import { eq, sql } from "drizzle-orm";
import type { Db, Queryable } from "../../../db/client.ts";
import { isUniqueViolation } from "../../../db/errors.ts";
import { users } from "../../../db/schema.ts";

export type { Db, Queryable };

/** 自分の情報として返す項目 */
export interface CurrentUser {
  username: string;
  email: string;
  bio: string | null;
}

const currentUserColumns = {
  username: users.username,
  email: users.email,
  bio: users.bio,
};

/** ID でユーザーを引く。なければ null。 */
export async function findUser(
  db: Queryable,
  id: number,
): Promise<CurrentUser | null> {
  const [row] = await db
    .select(currentUserColumns)
    .from(users)
    .where(eq(users.id, id));
  return row ?? null;
}

/**
 * ユーザーの username と bio を、渡された項目だけ更新し、更新後の値を返す。ユーザーがいなければ null を返す。
 * username がほかのユーザーに使われていれば "username_taken" を返す。
 */
export async function updateUser(
  db: Queryable,
  id: number,
  changes: { username?: string; bio?: string | null },
): Promise<CurrentUser | null | "username_taken"> {
  try {
    const [row] = await db
      .update(users)
      .set({ ...changes, updatedAt: sql`now()` })
      .where(eq(users.id, id))
      .returning(currentUserColumns);
    return row ?? null;
  } catch (error) {
    if (isUniqueViolation(error, "users_username_unique")) {
      return "username_taken";
    }
    throw error;
  }
}
