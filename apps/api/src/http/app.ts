import { Hono } from "hono";
import { requestId } from "hono/request-id";
import { NotFoundError } from "../shared/errors.ts";
import type { Logger } from "../shared/logger.ts";
import type { OidcClient } from "../shared/oidc.ts";
import { authRoutes } from "../modules/auth/http/routes.ts";
import type { authenticateSession } from "../modules/auth/transaction-scripts/authenticate-session.ts";
import { userRoutes } from "../modules/users/http/routes.ts";
import { profileRoutes } from "../modules/profiles/http/routes.ts";
import { articleRoutes } from "../modules/articles/http/routes.ts";
import { commentRoutes } from "../modules/comments/http/routes.ts";
import { tagRoutes } from "../modules/tags/http/routes.ts";
import type { AppEnv } from "./env.ts";
import { csrf } from "./middleware/csrf.ts";
import { errorHandler, wrapNonErrors } from "./middleware/error-handler.ts";
import { requestLogger } from "./middleware/logger.ts";
import { session } from "./middleware/session.ts";

/** アプリが外から受け取るもの。DB などの実体は、動かす場所ごとのアダプター（src/adapters）が作って渡す。 */
export interface AppDependencies {
  /** DB に問い合わせられるかを確かめる。できなければ例外を投げる。 */
  pingDatabase: () => Promise<void>;
  /** リポジトリの関数に渡す DB のクライアント */
  db: Parameters<typeof authenticateSession>[0];
  /** 自分のオリジン。更新系のリクエストの Origin ヘッダーと照合する。 */
  appOrigin: string;
  /** ログインで IdP とやり取りする OIDC のクライアント */
  oidc: OidcClient;
  logger: Logger;
}

/** アプリを組み立てる。動かす場所（Node.js、Lambda）には依存しない。 */
export function createApp(deps: AppDependencies): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.use(requestId({ headerName: "" }));
  app.use(requestLogger(deps.logger));
  app.use(wrapNonErrors());
  app.use("/api/*", csrf(deps.appOrigin), session(deps.db));
  app.onError(errorHandler(deps.logger));
  app.notFound(() => {
    throw new NotFoundError("route");
  });

  app.route("/api/auth", authRoutes(deps));
  app.route("/api/user", userRoutes(deps));
  app.route("/api/profiles", profileRoutes(deps));
  app.route("/api/articles", articleRoutes(deps));
  app.route("/api/articles/:slug/comments", commentRoutes(deps));
  app.route("/api/tags", tagRoutes(deps));

  app.get("/healthz", async (c) => {
    try {
      await deps.pingDatabase();
    } catch {
      return c.json({ status: "unavailable" }, 503);
    }
    return c.json({ status: "ok" });
  });

  return app;
}
