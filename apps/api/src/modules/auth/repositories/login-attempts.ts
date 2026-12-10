import { eq } from "drizzle-orm";
import type { Queryable } from "../../../db/client.ts";
import { loginAttempts } from "../../../db/schema.ts";

export async function insertLoginAttempt(
  db: Queryable,
  attempt: typeof loginAttempts.$inferInsert,
): Promise<void> {
  await db.insert(loginAttempts).values(attempt);
}

/** ログインの照合値を引き、同時に消す。同じ値を2度使えないようにするため。なければ null。 */
export async function takeLoginAttempt(
  db: Queryable,
  idHash: Buffer,
): Promise<{
  state: string;
  nonce: string;
  codeVerifier: string;
  expiresAt: Date;
} | null> {
  const [row] = await db
    .delete(loginAttempts)
    .where(eq(loginAttempts.idHash, idHash))
    .returning({
      state: loginAttempts.state,
      nonce: loginAttempts.nonce,
      codeVerifier: loginAttempts.codeVerifier,
      expiresAt: loginAttempts.expiresAt,
    });
  return row ?? null;
}
