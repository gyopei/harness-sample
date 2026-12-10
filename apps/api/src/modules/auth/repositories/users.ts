import { eq, sql } from "drizzle-orm";
import type { Queryable } from "../../../db/client.ts";
import { users } from "../../../db/schema.ts";

/**
 * IdP の sub でユーザーを探し、あればメールアドレスを更新し、なければ username で作る。ユーザーのIDを返す。
 * 作ろうとした username がほかのユーザーに使われていれば null を返す。
 */
export async function upsertUserBySubject(
  db: Queryable,
  user: { idpSubject: string; email: string; username: string },
): Promise<number | null> {
  // 一意制約の違反をエラーにすると、呼ぶ側のトランザクションが中断され、ユーザー名を引き直せない。ぶつかったら作らずに進む
  const [created] = await db
    .insert(users)
    .values(user)
    .onConflictDoNothing()
    .returning({ id: users.id });
  if (created !== undefined) return created.id;
  const [updated] = await db
    .update(users)
    .set({ email: user.email, updatedAt: sql`now()` })
    .where(eq(users.idpSubject, user.idpSubject))
    .returning({ id: users.id });
  return updated?.id ?? null;
}
