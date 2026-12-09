import { Hono } from "hono";
import { UnauthorizedError } from "../../../shared/errors.ts";
import type { OidcClient } from "../../../shared/oidc.ts";
import {
  clearLoginCookie,
  clearSessionCookie,
  getLoginCookie,
  getSessionCookie,
  setLoginCookie,
  setSessionCookie,
} from "../../../http/cookies.ts";
import type { AppEnv } from "../../../http/env.ts";
import { completeLogin } from "../transaction-scripts/complete-login.ts";
import { logout } from "../transaction-scripts/logout.ts";
import { startLogin } from "../transaction-scripts/start-login.ts";

/** /api/auth のルート。ログインの開始、IdP からのコールバック、ログアウト。 */
export function authRoutes(deps: {
  db: Parameters<typeof startLogin>[0];
  oidc: OidcClient;
}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  routes.get("/login", async (c) => {
    const { loginId, authorizationUrl } = await startLogin(
      deps.db,
      deps.oidc,
      new Date(),
    );
    setLoginCookie(c, loginId);
    return c.redirect(authorizationUrl.href, 302);
  });

  routes.get("/callback", async (c) => {
    const sessionId = await completeLogin(
      deps.db,
      deps.oidc,
      {
        loginId: getLoginCookie(c),
        callbackParams: new URL(c.req.url).searchParams,
      },
      new Date(),
    );
    clearLoginCookie(c);
    if (sessionId === null) return c.redirect("/login?error=login_failed", 302);
    setSessionCookie(c, sessionId);
    return c.redirect("/", 302);
  });

  routes.post("/logout", async (c) => {
    const sessionId = getSessionCookie(c);
    if (c.get("userId") === null || sessionId === undefined) {
      throw new UnauthorizedError("is missing");
    }
    const logoutUrl = await logout(deps.db, deps.oidc, sessionId);
    clearSessionCookie(c);
    return c.json({ logoutUrl: logoutUrl.href });
  });

  return routes;
}
