import { hashSessionId } from "../../../shared/session-id.ts";
import { isSessionActive, shouldTouchSession } from "../domain/session.ts";
import {
  findSession,
  touchSession,
  type Db,
} from "../repositories/sessions.ts";

/** Cookie のセッションIDから、ログインしているユーザーのIDを返す。セッションがないか使えなければ null。 */
export async function authenticateSession(
  db: Db,
  sessionId: string,
  now: Date,
): Promise<number | null> {
  const idHash = hashSessionId(sessionId);
  const session = await findSession(db, idHash);
  if (session === null || !isSessionActive(session, now)) return null;
  if (shouldTouchSession(session.lastSeenAt, now)) {
    await touchSession(db, idHash, now);
  }
  return session.userId;
}
