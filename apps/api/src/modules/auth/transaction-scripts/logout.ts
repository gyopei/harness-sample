import type { OidcClient } from "../../../shared/oidc.ts";
import { hashSessionId } from "../../../shared/session-id.ts";
import { deleteSession, type Db } from "../repositories/sessions.ts";

/** セッションを削除し、IdP 側のログインの状態を終わらせる URL を返す。 */
export async function logout(
  db: Db,
  oidc: OidcClient,
  sessionId: string,
): Promise<URL> {
  await db.transaction((tx) => deleteSession(tx, hashSessionId(sessionId)));
  return oidc.logoutUrl();
}
