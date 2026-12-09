import { Writable } from "node:stream";
import { eq } from "drizzle-orm";
import pino from "pino";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { loginAttempts, sessions, users } from "../../src/db/schema.ts";
import { createApp } from "../../src/http/app.ts";
import { UnauthorizedError } from "../../src/shared/errors.ts";
import { hashSessionId } from "../../src/shared/session-id.ts";
import { createTestOidcClient } from "../support/idp.ts";
import { createTestDatabase, type TestDatabase } from "../support/db.ts";
import { createSession } from "../support/session.ts";

const appOrigin = "http://localhost:4173";
const updateMethods = ["POST", "PUT", "DELETE", "PATCH"];

let testDatabase: TestDatabase;
let database: Database;
let logLines: Record<string, unknown>[];

beforeEach(async () => {
  testDatabase = await createTestDatabase();
  await migrateDatabase(testDatabase.url);
  database = createDatabase(testDatabase.url);
  logLines = [];
});

afterEach(async () => {
  await database.close();
  await testDatabase.drop();
});

function captureLogger() {
  const stream = new Writable({
    write(chunk, _encoding, done) {
      for (const line of chunk.toString().split("\n").filter(Boolean)) {
        logLines.push(JSON.parse(line));
      }
      done();
    },
  });
  return pino(stream);
}

// 認証が要る操作と任意の操作は、まだない（T-0010 から）。middleware を通る仮のルートを足して確かめる
function createTestApp() {
  const app = createApp({
    pingDatabase: database.ping,
    db: database.db,
    appOrigin,
    oidc: createTestOidcClient(appOrigin),
    logger: captureLogger(),
  });
  app.get("/api/optional", (c) => c.json({ userId: c.get("userId") }));
  app.get("/api/required", (c) => {
    const userId = c.get("userId");
    if (userId === null) throw new UnauthorizedError("is missing");
    return c.json({ userId });
  });
  app.on(updateMethods, "/api/required", (c) =>
    c.json({ userId: c.get("userId") }),
  );
  app.get("/api/boom", () => {
    throw new Error("unexpected detail");
  });
  app.get("/api/boom-non-error", () => {
    throw "unexpected detail";
  });
  // 同じ行を2回入れて一意制約で落とし、パラメーターを持つ DB のエラーを起こす
  app.get("/api/boom-query", async () => {
    const user = {
      idpSubject: "same-subject",
      username: "query-param-value",
      email: "query@example.com",
    };
    await database.db.insert(users).values(user);
    await database.db.insert(users).values(user);
  });
  app.get("/api/boom-secret-query", async () => {
    const attempt = {
      idHash: Buffer.from("same-id"),
      state: "secret-state-value",
      nonce: "secret-nonce-value",
      codeVerifier: "secret-verifier-value",
      expiresAt: new Date(),
    };
    await database.db.insert(loginAttempts).values(attempt);
    await database.db.insert(loginAttempts).values(attempt);
  });
  return app;
}

function withSession(sessionId: string, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("cookie", `__Host-session=${sessionId}`);
  return { ...init, headers };
}

async function setSession(
  sessionId: string,
  values: Partial<typeof sessions.$inferInsert>,
): Promise<void> {
  await database.db
    .update(sessions)
    .set(values)
    .where(eq(sessions.idHash, hashSessionId(sessionId)));
}

function expectSessionCookieCleared(res: Response): void {
  const attributes = (res.headers.get("set-cookie") ?? "").split("; ");
  expect(attributes[0]).toBe("__Host-session=");
  expect(attributes.slice(1).sort()).toEqual(
    ["HttpOnly", "Max-Age=0", "Path=/", "SameSite=Strict", "Secure"].sort(),
  );
}

describe("セッション", () => {
  it("有効なセッションなら、そのユーザーとして扱う", async () => {
    const { user, sessionId } = await createSession(database);
    const app = createTestApp();

    const res = await app.request("/api/required", withSession(sessionId));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ userId: user.id });
  });

  it("Cookie がなければ、認証が任意の操作は閲覧者なしとして扱う", async () => {
    const app = createTestApp();

    const res = await app.request("/api/optional");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ userId: null });
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("Cookie がなければ、認証が要る操作は 401 を返す", async () => {
    const app = createTestApp();

    const res = await app.request("/api/required");

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
  });

  it("有効期限を過ぎたセッションなら 401 を返し、Cookie を失効させる", async () => {
    const { sessionId } = await createSession(database);
    await setSession(sessionId, { expiresAt: new Date(Date.now() - 1000) });
    const app = createTestApp();

    for (const path of ["/api/required", "/api/optional"]) {
      const res = await app.request(path, withSession(sessionId));

      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ errors: { session: ["is invalid"] } });
      expectSessionCookieCleared(res);
    }
  });

  it("DB にないセッションIDなら 401 を返し、Cookie を失効させる", async () => {
    const app = createTestApp();

    const res = await app.request(
      "/api/optional",
      withSession("not-a-known-session"),
    );

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is invalid"] } });
    expectSessionCookieCleared(res);
  });
});

describe("CSRF", () => {
  it.each(updateMethods)(
    "%s は Origin が自分のオリジンと違えば 403 を返す",
    async (method) => {
      const { sessionId } = await createSession(database);
      const app = createTestApp();

      const res = await app.request(
        "/api/required",
        withSession(sessionId, {
          method,
          headers: { origin: "http://evil.example" },
        }),
      );

      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ errors: { origin: ["is invalid"] } });
    },
  );

  it.each(updateMethods)(
    "%s は Origin が自分のオリジンと一致すれば通す",
    async (method) => {
      const { user, sessionId } = await createSession(database);
      const app = createTestApp();

      const res = await app.request(
        "/api/required",
        withSession(sessionId, {
          method,
          headers: { origin: appOrigin },
        }),
      );

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ userId: user.id });
    },
  );
});

describe("エラー", () => {
  it.each([
    ["Error", "/api/boom"],
    ["Error でない値", "/api/boom-non-error"],
  ])(
    "想定外のエラー（%s）は 500 にし、詳細を返さず、同じリクエストの requestId とともにログに出す",
    async (_, path) => {
      const app = createTestApp();

      const res = await app.request(path);

      expect(res.status).toBe(500);
      const body = await res.text();
      expect(JSON.parse(body)).toEqual({
        errors: { server: ["internal error"] },
      });
      expect(body).not.toMatch(/unexpected detail/);
      const requestLine = logLines.find((line) => line.msg === "request");
      const errorLine = logLines.find((line) => line.level === 50);
      expect(requestLine).toMatchObject({ status: 500 });
      expect(errorLine).toMatchObject({
        requestId: requestLine!.requestId,
        err: expect.objectContaining({
          message: expect.stringContaining("unexpected detail"),
        }),
      });
    },
  );
});

describe("DB のエラーのログ", () => {
  it("クエリと、パラメーターと、DB のエラーの理由を出す", async () => {
    const app = createTestApp();

    const res = await app.request("/api/boom-query");

    expect(res.status).toBe(500);
    const errorLine = logLines.find((line) => line.level === 50);
    const logged = JSON.stringify(errorLine);
    expect(logged).toContain('insert into \\"users\\"');
    expect(logged).toContain("query-param-value");
    expect(logged).toContain("duplicate key value");
  });

  it("秘密を持つテーブル（login_attempts）のクエリなら、パラメーターを出さない", async () => {
    const app = createTestApp();

    const res = await app.request("/api/boom-secret-query");

    expect(res.status).toBe(500);
    const errorLine = logLines.find((line) => line.level === 50);
    const logged = JSON.stringify(logLines);
    expect(JSON.stringify(errorLine)).toContain(
      'insert into \\"login_attempts\\"',
    );
    expect(logged).not.toContain("secret-state-value");
    expect(logged).not.toContain("secret-nonce-value");
    expect(logged).not.toContain("secret-verifier-value");
  });
});

describe("どのルートにも当たらないパス", () => {
  it.each(["GET", "POST"])(
    "%s は 404 を GenericErrorModel の形で返す",
    async (method) => {
      const app = createTestApp();

      const res = await app.request("/api/no-such-route", {
        method,
        headers: { origin: appOrigin },
      });

      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ errors: { route: ["not found"] } });
    },
  );
});

describe("ログ", () => {
  it("1リクエストにつき1行、requestId、ルート、ステータス、処理時間、ユーザーIDを出す", async () => {
    const { user, sessionId } = await createSession(database);
    const app = createTestApp();

    await app.request("/api/required", withSession(sessionId));

    const requestLines = logLines.filter((line) => line.msg === "request");
    expect(requestLines).toEqual([
      expect.objectContaining({
        requestId: expect.any(String),
        method: "GET",
        route: "/api/required",
        status: 200,
        durationMs: expect.any(Number),
        userId: user.id,
      }),
    ]);
  });

  it("requestId は、リクエストの X-Request-Id ではなく、api が作った値を使う", async () => {
    const app = createTestApp();

    await app.request("/api/optional", {
      headers: { "x-request-id": "forged-request-id" },
    });

    const [line] = logLines.filter((l) => l.msg === "request");
    expect(line!.requestId).toEqual(expect.any(String));
    expect(line!.requestId).not.toBe("forged-request-id");
  });

  it("Cookie、セッションID、本文をログに出さない", async () => {
    const { sessionId } = await createSession(database);
    const app = createTestApp();

    await app.request(
      "/api/required",
      withSession(sessionId, {
        method: "POST",
        headers: { origin: appOrigin, "content-type": "application/json" },
        body: JSON.stringify({ secret: "body-secret-value" }),
      }),
    );
    await app.request("/api/boom", withSession(sessionId));

    const logged = JSON.stringify(logLines);
    expect(logLines.length).toBeGreaterThan(0);
    expect(logged).not.toContain(sessionId);
    expect(logged).not.toContain("__Host-session");
    expect(logged).not.toContain("body-secret-value");
  });
});
