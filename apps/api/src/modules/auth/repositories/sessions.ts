import { eq } from "drizzle-orm";
import type { Db } from "../../../db/client.ts";
import { sessions } from "../../../db/schema.ts";

export type { Db };

/** セッションIDのハッシュでセッションを引く。なければ null。 */
export async function findSession(
  db: Db,
  idHash: Buffer,
): Promise<{ userId: number; expiresAt: Date; lastSeenAt: Date } | null> {
  const [row] = await db
    .select({
      userId: sessions.userId,
      expiresAt: sessions.expiresAt,
      lastSeenAt: sessions.lastSeenAt,
    })
    .from(sessions)
    .where(eq(sessions.idHash, idHash));
  return row ?? null;
}

/** 最終アクセス日時を書き込む。 */
export async function touchSession(
  db: Db,
  idHash: Buffer,
  now: Date,
): Promise<void> {
  await db
    .update(sessions)
    .set({ lastSeenAt: now })
    .where(eq(sessions.idHash, idHash));
}
