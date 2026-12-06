import { Hono } from "hono";

// アプリが外から受け取るもの。DB などの実体は、動かす場所ごとのアダプターが作って渡す
export interface AppDependencies {
  // DB に問い合わせられるかを確かめる。できなければ例外を投げる
  pingDatabase: () => Promise<void>;
}

// アプリの組み立て。動かす場所（Node.js、Lambda）に依存させない。動かす場所ごとの違いは src/adapters に置く
export function createApp(deps: AppDependencies): Hono {
  const app = new Hono();

  // DB まで通っているかを返す。スモークテストで使う。原因は応答に出さない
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
