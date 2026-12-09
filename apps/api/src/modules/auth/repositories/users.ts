import { DrizzleQueryError, sql } from "drizzle-orm";
import pg from "pg";
import type { Db } from "../../../db/client.ts";
import { users } from "../../../db/schema.ts";

/**
 * IdP の sub でユーザーを探し、あればメールアドレスを更新し、なければ username で作る。ユーザーのIDを返す。
 * 作ろうとした username がほかのユーザーに使われていれば null を返す。
 */
export async function upsertUserBySubject(
  db: Db,
  user: { idpSubject: string; email: string; username: string },
): Promise<number | null> {
  try {
    const [row] = await db
      .insert(users)
      .values(user)
      .onConflictDoUpdate({
        target: users.idpSubject,
        set: { email: user.email, updatedAt: sql`now()` },
      })
      .returning({ id: users.id });
    return row!.id;
  } catch (error) {
    if (isUniqueViolation(error, "users_username_unique")) return null;
    throw error;
  }
}

function isUniqueViolation(error: unknown, constraint: string): boolean {
  const cause = error instanceof DrizzleQueryError ? error.cause : error;
  return (
    cause instanceof pg.DatabaseError &&
    cause.code === "23505" &&
    cause.constraint === constraint
  );
}
