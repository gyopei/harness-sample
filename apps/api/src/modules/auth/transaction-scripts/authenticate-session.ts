import { hashSessionId } from "../../../shared/session-id.ts";
import { isSessionActive } from "../domain/session.ts";
import { findSession, type Db } from "../repositories/sessions.ts";

/** Cookie のセッションIDから、ログインしているユーザーのIDを返す。セッションがないか使えなければ null。 */
export async function authenticateSession(
  db: Db,
  sessionId: string,
  now: Date,
): Promise<number | null> {
  const session = await findSession(db, hashSessionId(sessionId));
  if (session === null || !isSessionActive(session, now)) return null;
  return session.userId;
}
