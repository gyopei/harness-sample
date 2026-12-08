import { Hono } from "hono";

/** アプリが外から受け取るもの。DB などの実体は、動かす場所ごとのアダプター（src/adapters）が作って渡す。 */
export interface AppDependencies {
  /** DB に問い合わせられるかを確かめる。できなければ例外を投げる。 */
  pingDatabase: () => Promise<void>;
}

/** アプリを組み立てる。動かす場所（Node.js、Lambda）には依存しない（docs/adr/0004-api-framework.md）。 */
export function createApp(deps: AppDependencies): Hono {
  const app = new Hono();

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
