import type { OidcClient } from "../../../shared/oidc.ts";
import {
  generateSessionId,
  hashSessionId,
} from "../../../shared/session-id.ts";
import { loginAttemptLifetimeMs } from "../domain/login-attempt.ts";
import { insertLoginAttempt } from "../repositories/login-attempts.ts";
import type { Db } from "../repositories/sessions.ts";

/**
 * ログインを始める。照合値（state、nonce、code_verifier）を DB に保存し、それを引くためのIDと、IdP の認可の URL を返す。
 * IDはログイン用の Cookie に入れる。DB にはIDのハッシュだけを置く。
 */
export async function startLogin(
  db: Db,
  oidc: OidcClient,
  now: Date,
): Promise<{ loginId: string; authorizationUrl: URL }> {
  const { authorizationUrl, checks } = await oidc.startLogin();
  const loginId = generateSessionId();
  await db.transaction((tx) =>
    insertLoginAttempt(tx, {
      idHash: hashSessionId(loginId),
      ...checks,
      expiresAt: new Date(now.getTime() + loginAttemptLifetimeMs),
    }),
  );
  return { loginId, authorizationUrl };
}
