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
          // 有効なセッションの条件: docs/concepts/auth.md#方針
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

  app.get("/api/auth/login", (c) => c.redirect("/api/user", 302));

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

async function startServer(app: Hono): Promise<string> {
  return new Promise((resolve) => {
    const server = serve({ fetch: app.fetch, port: 0 }, (info) => {
      resolve(`http://localhost:${info.port}`);
    });
    servers.push(server);
  });
}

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
