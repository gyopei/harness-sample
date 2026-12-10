import type { OidcClient } from "../../../shared/oidc.ts";
import {
  generateSessionId,
  hashSessionId,
} from "../../../shared/session-id.ts";
import { canCompleteLogin } from "../domain/login-attempt.ts";
import { sessionLifetimeMs } from "../domain/session.ts";
import { takeLoginAttempt } from "../repositories/login-attempts.ts";
import { insertSession, type Db } from "../repositories/sessions.ts";
import { signInUser } from "./sign-in-user.ts";

/**
 * IdP から戻ったログインを完了し、新しいセッションIDを返す。照合値は、成否にかかわらず消す。
 * 照合値がない、期限切れ、state が合わない、IdP が断った、のどれかなら、セッションを作らずに null を返す。
 *
 * トランザクションは2つに分ける。照合値を消すのと、ユーザーとセッションを作るのを1つにすると、
 * IdP が断ったときに巻き戻って照合値が残り、同じ照合値を2度使えてしまう。IdP に問い合わせる間、DB の接続も持ち続けない。
 */
export async function completeLogin(
  db: Db,
  oidc: OidcClient,
  input: { loginId: string | undefined; callbackParams: URLSearchParams },
  now: Date,
): Promise<string | null> {
  if (input.loginId === undefined) return null;
  const loginIdHash = hashSessionId(input.loginId);
  const attempt = await db.transaction((tx) =>
    takeLoginAttempt(tx, loginIdHash),
  );
  const state = input.callbackParams.get("state") ?? undefined;
  if (attempt === null || !canCompleteLogin(attempt, state, now)) return null;

  const idpUser = await oidc.completeLogin(input.callbackParams, attempt);
  if (idpUser === null) return null;

  const sessionId = generateSessionId();
  await db.transaction(async (tx) => {
    const userId = await signInUser(tx, idpUser);
    await insertSession(tx, {
      idHash: hashSessionId(sessionId),
      userId,
      expiresAt: new Date(now.getTime() + sessionLifetimeMs),
    });
  });
  return sessionId;
}
