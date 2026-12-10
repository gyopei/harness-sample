import { eq } from "drizzle-orm";
import type { Db, Queryable } from "../../../db/client.ts";
import { sessions } from "../../../db/schema.ts";

export type { Db, Queryable };

/** セッションIDのハッシュでセッションを引く。なければ null。 */
export async function findSession(
  db: Queryable,
  idHash: Buffer,
): Promise<{ userId: number; expiresAt: Date } | null> {
  const [row] = await db
    .select({ userId: sessions.userId, expiresAt: sessions.expiresAt })
    .from(sessions)
    .where(eq(sessions.idHash, idHash));
  return row ?? null;
}

export async function insertSession(
  db: Queryable,
  session: { idHash: Buffer; userId: number; expiresAt: Date },
): Promise<void> {
  await db.insert(sessions).values(session);
}

export async function deleteSession(
  db: Queryable,
  idHash: Buffer,
): Promise<void> {
  await db.delete(sessions).where(eq(sessions.idHash, idHash));
}
