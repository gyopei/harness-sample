import type { MiddlewareHandler } from "hono";
import { authenticateSession } from "../../modules/auth/transaction-scripts/authenticate-session.ts";
import { UnauthorizedError } from "../../shared/errors.ts";
import { getSessionCookie } from "../cookies.ts";
import type { AppEnv } from "../env.ts";

/**
 * セッションの Cookie からユーザーを決め、userId に置く。Cookie がなければ null（閲覧者なし）にする。
 * Cookie があってもセッションが使えなければ 401 にする。認証が要るかどうかは、ルートが userId を見て決める。
 */
export function session(
  db: Parameters<typeof authenticateSession>[0],
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const sessionId = getSessionCookie(c);
    c.set("userId", null);
    if (sessionId !== undefined) {
      const userId = await authenticateSession(db, sessionId, new Date());
      if (userId === null) throw new UnauthorizedError("is invalid");
      c.set("userId", userId);
    }
    await next();
  };
}
