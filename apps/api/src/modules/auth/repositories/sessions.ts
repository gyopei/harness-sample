import { eq } from "drizzle-orm";
import type { Db } from "../../../db/client.ts";
import { sessions } from "../../../db/schema.ts";

export type { Db };

/** セッションIDのハッシュでセッションを引く。なければ null。 */
export async function findSession(
  db: Db,
  idHash: Buffer,
): Promise<{ userId: number; expiresAt: Date } | null> {
  const [row] = await db
    .select({ userId: sessions.userId, expiresAt: sessions.expiresAt })
    .from(sessions)
    .where(eq(sessions.idHash, idHash));
  return row ?? null;
}
