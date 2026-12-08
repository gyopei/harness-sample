// テストのクライアント自体のテスト。DB に直接作ったセッションの Cookie と Origin を付けて送ること、
// アプリを直接呼ぶ形と起動済みのサーバーに送る形のどちらでも同じに動くこと、応答を OpenAPI と照合することを確かめる。
// 相手のアプリは、ここで組み立てる模擬のもの（本物のルートはまだない）
import { serve, type ServerType } from "@hono/node-server";
import { and, eq, gt, sql } from "drizzle-orm";
import { Hono } from "hono";
import { getCookie } from "hono/cookie";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { sessions, users } from "../../src/db/schema.ts";
import { createClient } from "./client.ts";
import { createTestDatabase, type TestDatabase } from "./db.ts";
import { createSession, hashSessionId } from "./session.ts";

const origin = "http://localhost:5173";

let testDatabase: TestDatabase;
let database: Database;

beforeEach(async () => {
  testDatabase = await createTestDatabase();
  await migrateDatabase(testDatabase.url);
  database = createDatabase(testDatabase.url);
});

afterEach(async () => {
  await database.close();
  await testDatabase.drop();
});

// Cookie のセッションIDから、DB のセッションとユーザーを引く模擬のアプリ
function createStubApp(): Hono {
  const app = new Hono();

  app.get("/api/user", async (c) => {
    const id = getCookie(c, "__Host-session");
    if (id === undefined) {
      return c.json({ errors: { session: ["is missing"] } }, 401);
    }
    const [row] = await database.db
      .select({ email: users.email, username: users.username, bio: users.bio })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(
        and(
          eq(sessions.idHash, hashSessionId(id)),
          // 有効なセッションだけ（docs/concepts/auth.md）
          gt(sessions.expiresAt, sql`now()`),
          gt(sessions.lastSeenAt, sql`now() - interval '14 days'`),
        ),
      );
    if (row === undefined) {
      return c.json({ errors: { session: ["is invalid"] } }, 401);
    }
    return c.json({ user: row });
  });

  app.post("/api/auth/logout", (c) => {
    if (c.req.header("origin") !== origin) {
      return c.json({ errors: { origin: ["is invalid"] } }, 403);
    }
    return c.json({ logoutUrl: "http://localhost:8080/logout" });
  });

  // 302 で同じサーバーの別のパスに向ける。たどると GET /api/user の 401 が返る
  app.get("/api/auth/login", (c) => c.redirect("/api/user", 302));

  // OpenAPI と違う形の応答（username がない）
  app.get("/api/profiles/:username", (c) =>
    c.json({ profile: { bio: null, following: false } }),
  );

  return app;
}

const servers: ServerType[] = [];

afterEach(async () => {
  await Promise.all(
    servers
      .splice(0)
      .map((server) => new Promise((resolve) => server.close(resolve))),
  );
});

// 模擬のアプリを空いているポートで起動し、その URL を返す
async function startServer(app: Hono): Promise<string> {
  return new Promise((resolve) => {
    const server = serve({ fetch: app.fetch, port: 0 }, (info) => {
      resolve(`http://localhost:${info.port}`);
    });
    servers.push(server);
  });
}

// アプリを直接呼ぶ形と、起動済みのサーバーに送る形の両方で流す
const targets = [
  { name: "app.request()", target: async (app: Hono) => ({ app }) },
  {
    name: "baseUrl",
    target: async (app: Hono) => ({ baseUrl: await startServer(app) }),
  },
];

describe.each(targets)("テストのクライアント（$name）", ({ target }) => {
  it("DB に作ったセッションの Cookie を送る", async () => {
    const { sessionId, user } = await createSession(database);
    const request = createClient({
      ...(await target(createStubApp())),
      sessionId,
    });

    const res = await request("/api/user");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      user: { email: user.email, username: user.username, bio: user.bio },
    });
  });

  it("セッションを渡さなければ Cookie を送らない", async () => {
    const request = createClient(await target(createStubApp()));

    const res = await request("/api/user");

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
  });

  it("更新系の操作に Origin を付ける", async () => {
    const { sessionId } = await createSession(database);
    const request = createClient({
      ...(await target(createStubApp())),
      sessionId,
      origin,
    });

    const res = await request("/api/auth/logout", { method: "POST" });

    expect(res.status).toBe(200);
  });

  it("呼び出しで渡した Origin を優先する", async () => {
    const request = createClient({
      ...(await target(createStubApp())),
      origin,
    });

    const res = await request("/api/auth/logout", {
      method: "POST",
      headers: { origin: "http://evil.example" },
    });

    expect(res.status).toBe(403);
  });

  it("リダイレクトをたどらず、302 のまま照合して返す", async () => {
    const request = createClient(await target(createStubApp()));

    const res = await request("/api/auth/login");

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/api/user");
  });

  it("OpenAPI と違う形の応答なら失敗する", async () => {
    const request = createClient(await target(createStubApp()));

    await expect(request("/api/profiles/alice")).rejects.toThrow(/username/);
  });
});

describe("テストのクライアントが付けるヘッダー", () => {
  // 受け取ったヘッダーを残し、respond の応答を返すアプリ。既定は OpenAPI どおりの GET /api/user と PUT /api/user の応答
  function createRecordingApp(
    respond: () => Response = () =>
      Response.json({
        user: { email: "alice@example.com", username: "alice", bio: null },
      }),
  ) {
    const received: Headers[] = [];
    const app = {
      request(_path: string, init?: RequestInit) {
        received.push(new Headers(init?.headers));
        return respond();
      },
    };
    return { app, received };
  }

  it("PUT と DELETE に Origin を付ける", async () => {
    const { app, received } = createRecordingApp();
    const request = createClient({ app, origin });
    await request("/api/user", { method: "PUT" });

    const deleted = createRecordingApp(
      () => new Response(null, { status: 204 }),
    );
    const requestDelete = createClient({ app: deleted.app, origin });
    await requestDelete("/api/articles/a-1", { method: "DELETE" });

    expect(received[0]!.get("origin")).toBe(origin);
    expect(deleted.received[0]!.get("origin")).toBe(origin);
  });

  it("GET には Origin を付けない", async () => {
    const { app, received } = createRecordingApp();
    const request = createClient({ app, origin });

    await request("/api/user");

    expect(received[0]!.has("origin")).toBe(false);
  });

  it("呼び出しで渡した Cookie を、sessionId より優先する", async () => {
    const { app, received } = createRecordingApp();
    const request = createClient({ app, sessionId: "mine" });

    await request("/api/user", {
      headers: { cookie: "__Host-session=theirs" },
    });

    expect(received[0]!.get("cookie")).toBe("__Host-session=theirs");
  });
});
