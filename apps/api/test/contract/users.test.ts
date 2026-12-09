import { eq } from "drizzle-orm";
import { pino } from "pino";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { users } from "../../src/db/schema.ts";
import { createApp } from "../../src/http/app.ts";
import { createClient, type ApiRequest } from "../support/client.ts";
import { createTestDatabase, type TestDatabase } from "../support/db.ts";
import { createTestOidcClient } from "../support/idp.ts";
import { createSession, type TestUser } from "../support/session.ts";

const appOrigin = "http://localhost:4173";

let testDatabase: TestDatabase;
let database: Database;
let app: ReturnType<typeof createApp>;

beforeEach(async () => {
  testDatabase = await createTestDatabase();
  await migrateDatabase(testDatabase.url);
  database = createDatabase(testDatabase.url);
  app = createApp({
    pingDatabase: database.ping,
    db: database.db,
    appOrigin,
    oidc: createTestOidcClient(appOrigin),
    logger: pino({ level: "silent" }),
  });
});

afterEach(async () => {
  await database.close();
  await testDatabase.drop();
});

/** ユーザーとセッションを作り、そのセッションで呼ぶクライアントを返す。 */
async function signedIn(
  user: Parameters<typeof createSession>[1] = {},
): Promise<{ user: TestUser; request: ApiRequest }> {
  const created = await createSession(database, user);
  return {
    user: created.user,
    request: createClient({
      app,
      sessionId: created.sessionId,
      origin: appOrigin,
    }),
  };
}

function put(body: unknown): RequestInit {
  return {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

async function userRow(id: number) {
  const [row] = await database.db
    .select({
      username: users.username,
      email: users.email,
      bio: users.bio,
    })
    .from(users)
    .where(eq(users.id, id));
  return row!;
}

describe("GET /api/user", () => {
  it("ログインしているユーザーの username、email、bio を返す", async () => {
    const { request } = await signedIn({
      username: "alice",
      email: "alice@example.com",
    });

    const res = await request("/api/user");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      user: { username: "alice", email: "alice@example.com", bio: null },
    });
  });

  it("セッションがなければ 401 を返す", async () => {
    const request = createClient({ app, origin: appOrigin });

    const res = await request("/api/user");

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
  });
});

describe("PUT /api/user", () => {
  it("bio を更新して返し、GET でも同じ値を返す", async () => {
    const { user, request } = await signedIn({ username: "alice" });

    const res = await request(
      "/api/user",
      put({ user: { bio: "Updated bio" } }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      user: { username: "alice", email: user.email, bio: "Updated bio" },
    });
    const after = await request("/api/user");
    expect((await after.json()).user.bio).toBe("Updated bio");
  });

  it("bio に null を送ると、bio を消す", async () => {
    const { user, request } = await signedIn({ bio: "Temporary bio" });

    const res = await request("/api/user", put({ user: { bio: null } }));

    expect(res.status).toBe(200);
    expect((await res.json()).user.bio).toBeNull();
    expect((await userRow(user.id)).bio).toBeNull();
  });

  it.each(["", "  \n"])(
    "bio に空白だけの文字列（%j）を送ると 422 を返し、変えない",
    async (bio) => {
      const { user, request } = await signedIn({ bio: "Updated bio" });

      const res = await request("/api/user", put({ user: { bio } }));

      expect(res.status).toBe(422);
      expect(await res.json()).toEqual({
        errors: { bio: ["can't be blank"] },
      });
      expect((await userRow(user.id)).bio).toBe("Updated bio");
    },
  );

  it("bio は受け取ったまま保存する（前後の空白を除かない）", async () => {
    const { user, request } = await signedIn();

    await request("/api/user", put({ user: { bio: "  hello\n" } }));

    expect((await userRow(user.id)).bio).toBe("  hello\n");
  });

  it("username を前後の空白を除いて更新し、ほかの項目は変えない", async () => {
    const { user, request } = await signedIn({ bio: "Updated bio" });

    const res = await request(
      "/api/user",
      put({ user: { username: " bob " } }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      user: { username: "bob", email: user.email, bio: "Updated bio" },
    });
    expect(await userRow(user.id)).toEqual({
      username: "bob",
      email: user.email,
      bio: "Updated bio",
    });
  });

  it("email を送っても変えない（メールアドレスは IdP で管理する）", async () => {
    const { user, request } = await signedIn();

    const res = await request(
      "/api/user",
      put({ user: { username: "bob", email: "other@example.com" } }),
    );

    expect(res.status).toBe(200);
    expect((await res.json()).user.email).toBe(user.email);
    expect((await userRow(user.id)).email).toBe(user.email);
  });

  it("ほかのユーザーが使っている username なら 409 を返し、変えない", async () => {
    await createSession(database, { username: "taken" });
    const { user, request } = await signedIn({ username: "alice" });

    const res = await request(
      "/api/user",
      put({ user: { username: "taken" } }),
    );

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      errors: { username: ["has already been taken"] },
    });
    expect((await userRow(user.id)).username).toBe("alice");
  });

  it("username は大文字と小文字を区別する", async () => {
    await createSession(database, { username: "taken" });
    const { request } = await signedIn();

    const res = await request(
      "/api/user",
      put({ user: { username: "Taken" } }),
    );

    expect(res.status).toBe(200);
    expect((await res.json()).user.username).toBe("Taken");
  });

  it("自分の今の username を送っても 409 にしない", async () => {
    const { request } = await signedIn({ username: "alice" });

    const res = await request(
      "/api/user",
      put({ user: { username: "alice" } }),
    );

    expect(res.status).toBe(200);
  });

  it("username は50文字、bio は1000文字まで受け付ける", async () => {
    const { request } = await signedIn();
    const username = "a".repeat(50);
    const bio = "b".repeat(1000);

    const res = await request("/api/user", put({ user: { username, bio } }));

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ user: { username, bio } });
  });

  it.each([
    [
      "username が空白だけ",
      { username: "  " },
      { username: ["can't be blank"] },
    ],
    [
      "username が50文字を超える",
      { username: "a".repeat(51) },
      { username: ["is too long"] },
    ],
    [
      "bio が1000文字を超える",
      { bio: "a".repeat(1001) },
      { bio: ["is too long"] },
    ],
    ["username が文字列でない", { username: 1 }, { username: ["is invalid"] }],
    [
      "username と bio を送り、username が50文字を超える",
      { username: "a".repeat(51), bio: "b" },
      { username: ["is too long"] },
    ],
    ["項目が1つもない", {}, { user: ["can't be blank"] }],
    [
      "変えられない項目（email）しかない",
      { email: "x@example.com" },
      { user: ["can't be blank"] },
    ],
  ])("%s なら 422 を返し、変えない", async (_, input, errors) => {
    const { user, request } = await signedIn({ username: "alice" });

    const res = await request("/api/user", put({ user: input }));

    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ errors });
    expect((await userRow(user.id)).username).toBe("alice");
  });

  it("user がなければ 422 を返す", async () => {
    const { request } = await signedIn();

    const res = await request("/api/user", put({ bio: "x" }));

    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ errors: { user: ["can't be blank"] } });
  });

  it("リクエストボディが JSON として読めなければ 422 を返す", async () => {
    const { request } = await signedIn();

    const res = await request("/api/user", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: '{"user": {',
    });

    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ errors: { body: ["is invalid"] } });
  });

  it("セッションがなければ 401 を返す", async () => {
    const request = createClient({ app, origin: appOrigin });

    const res = await request("/api/user", put({ user: { bio: "x" } }));

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
  });

  it.each([
    ["Origin が違う", { origin: "http://evil.example" }],
    ["Origin がない", {}],
  ])("%s なら 403 を返し、変えない（QS-07）", async (_, originHeader) => {
    const { user, sessionId } = await createSession(database, {
      username: "alice",
    });
    // Origin を自分で決めるので、Origin を付けないクライアントで呼ぶ
    const request = createClient({ app, sessionId });

    const res = await request("/api/user", {
      method: "PUT",
      headers: { "content-type": "application/json", ...originHeader },
      body: JSON.stringify({ user: { username: "bob", bio: "changed" } }),
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ errors: { origin: ["is invalid"] } });
    expect(await userRow(user.id)).toEqual({
      username: "alice",
      email: user.email,
      bio: null,
    });
  });
});
