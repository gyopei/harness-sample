// profiles.hurl と errors_profiles.hurl を移したもの。移さなかったアサーションは PR に書く
import { and, eq } from "drizzle-orm";
import pino from "pino";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { follows } from "../../src/db/schema.ts";
import { createApp } from "../../src/http/app.ts";
import { createClient } from "../support/client.ts";
import { createTestDatabase, type TestDatabase } from "../support/db.ts";
import { createTestOidcClient } from "../support/idp.ts";
import { createSession } from "../support/session.ts";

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
async function signedIn(username: string) {
  const created = await createSession(database, { username });
  return {
    user: created.user,
    sessionId: created.sessionId,
    request: createClient({
      app,
      sessionId: created.sessionId,
      origin: appOrigin,
    }),
  };
}

/** follower が followee をフォローしている行があるか */
async function isFollowing(followerId: number, followeeId: number) {
  const rows = await database.db
    .select()
    .from(follows)
    .where(
      and(
        eq(follows.followerId, followerId),
        eq(follows.followeeId, followeeId),
      ),
    );
  return rows.length === 1;
}

describe("GET /api/profiles/{username}", () => {
  it("ログインしていなければ、following を false にしてプロフィールを返す", async () => {
    await createSession(database, { username: "celeb", bio: "I am famous" });
    const request = createClient({ app });

    const res = await request("/api/profiles/celeb");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      profile: { username: "celeb", bio: "I am famous", following: false },
    });
  });

  it("bio がなければ null を返す", async () => {
    await createSession(database, { username: "celeb" });
    const { request } = await signedIn("alice");

    const res = await request("/api/profiles/celeb");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      profile: { username: "celeb", bio: null, following: false },
    });
  });

  it("ログインしているユーザーがフォローしていれば、following を true にする", async () => {
    await createSession(database, { username: "celeb" });
    const { request } = await signedIn("alice");
    await request("/api/profiles/celeb/follow", { method: "POST" });

    const res = await request("/api/profiles/celeb");

    expect((await res.json()).profile.following).toBe(true);
  });

  it("following は見ている人から見た値にする（ほかの人のフォローは数えない）", async () => {
    await createSession(database, { username: "celeb" });
    const alice = await signedIn("alice");
    await alice.request("/api/profiles/celeb/follow", { method: "POST" });
    const bob = await signedIn("bob");

    const res = await bob.request("/api/profiles/celeb");

    expect((await res.json()).profile.following).toBe(false);
  });

  it("フォローされている側から見ても、following はフォローしている人のものにならない", async () => {
    const celeb = await signedIn("celeb");
    const alice = await signedIn("alice");
    await alice.request("/api/profiles/celeb/follow", { method: "POST" });

    const res = await celeb.request("/api/profiles/alice");

    expect((await res.json()).profile.following).toBe(false);
  });

  it("自分のプロフィールも返し、following は false にする", async () => {
    const { request } = await signedIn("alice");

    const res = await request("/api/profiles/alice");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      profile: { username: "alice", bio: null, following: false },
    });
  });

  it("いないユーザーなら 404 を返す", async () => {
    const request = createClient({ app });

    const res = await request("/api/profiles/unknown-user");

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ errors: { profile: ["not found"] } });
  });

  it("username は大文字と小文字を区別する", async () => {
    await createSession(database, { username: "celeb" });
    const request = createClient({ app });

    const res = await request("/api/profiles/Celeb");

    expect(res.status).toBe(404);
  });

  it("URL エンコードした username でも引ける", async () => {
    await createSession(database, { username: "ce leb" });
    const request = createClient({ app });

    const res = await request("/api/profiles/ce%20leb");

    expect(res.status).toBe(200);
    expect((await res.json()).profile.username).toBe("ce leb");
  });

  it("セッションが無効なら 401 を返す", async () => {
    await createSession(database, { username: "celeb" });
    const request = createClient({ app, sessionId: "not-a-session" });

    const res = await request("/api/profiles/celeb");

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is invalid"] } });
  });
});

describe("POST /api/profiles/{username}/follow", () => {
  it("フォローして、following を true にしたプロフィールを返す", async () => {
    const celeb = await createSession(database, {
      username: "celeb",
      bio: "I am famous",
    });
    const { user, request } = await signedIn("alice");

    const res = await request("/api/profiles/celeb/follow", {
      method: "POST",
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      profile: { username: "celeb", bio: "I am famous", following: true },
    });
    expect(await isFollowing(user.id, celeb.user.id)).toBe(true);
  });

  it("フォローしたことは、フォローされた側のフォローにはならない", async () => {
    const celeb = await createSession(database, { username: "celeb" });
    const { user, request } = await signedIn("alice");

    await request("/api/profiles/celeb/follow", { method: "POST" });

    expect(await isFollowing(celeb.user.id, user.id)).toBe(false);
  });

  it("すでにフォローしていても、エラーにせず following を true にして返す", async () => {
    await createSession(database, { username: "celeb" });
    const { request } = await signedIn("alice");
    await request("/api/profiles/celeb/follow", { method: "POST" });

    const res = await request("/api/profiles/celeb/follow", {
      method: "POST",
    });

    expect(res.status).toBe(200);
    expect((await res.json()).profile.following).toBe(true);
  });

  it("自分自身なら 422 を返し、フォローしない", async () => {
    const { user, request } = await signedIn("alice");

    const res = await request("/api/profiles/alice/follow", {
      method: "POST",
    });

    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({
      errors: { profile: ["cannot follow yourself"] },
    });
    expect(await isFollowing(user.id, user.id)).toBe(false);
  });

  it("いないユーザーなら 404 を返す", async () => {
    const { request } = await signedIn("alice");

    const res = await request("/api/profiles/unknown-user/follow", {
      method: "POST",
    });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ errors: { profile: ["not found"] } });
  });

  it("セッションがなければ 401 を返し、フォローしない", async () => {
    await createSession(database, { username: "celeb" });
    const request = createClient({ app, origin: appOrigin });

    const res = await request("/api/profiles/celeb/follow", {
      method: "POST",
    });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
    expect(await database.db.select().from(follows)).toEqual([]);
  });

  it("いないユーザーでも、セッションがなければ 404 より先に 401 を返す", async () => {
    const request = createClient({ app, origin: appOrigin });

    const res = await request("/api/profiles/unknown-user/follow", {
      method: "POST",
    });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
  });

  it.each([
    ["Origin が違う", { origin: "http://evil.example" }],
    ["Origin がない", {}],
  ])("%s なら 403 を返し、フォローしない（QS-07）", async (_, originHeader) => {
    await createSession(database, { username: "celeb" });
    const { sessionId } = await createSession(database, { username: "alice" });
    // Origin を自分で決めるので、Origin を付けないクライアントで呼ぶ
    const request = createClient({ app, sessionId });

    const res = await request("/api/profiles/celeb/follow", {
      method: "POST",
      headers: originHeader,
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ errors: { origin: ["is invalid"] } });
    expect(await database.db.select().from(follows)).toEqual([]);
  });
});

describe("DELETE /api/profiles/{username}/follow", () => {
  it("フォローを解除して、following を false にしたプロフィールを返し、GET でも false になる", async () => {
    const celeb = await createSession(database, { username: "celeb" });
    const { user, request } = await signedIn("alice");
    await request("/api/profiles/celeb/follow", { method: "POST" });

    const res = await request("/api/profiles/celeb/follow", {
      method: "DELETE",
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      profile: { username: "celeb", bio: null, following: false },
    });
    expect(await isFollowing(user.id, celeb.user.id)).toBe(false);
    const after = await request("/api/profiles/celeb");
    expect((await after.json()).profile.following).toBe(false);
  });

  it("同じ人がほかのユーザーにしているフォローは解除しない", async () => {
    await createSession(database, { username: "celeb" });
    const dave = await createSession(database, { username: "dave" });
    const { user, request } = await signedIn("alice");
    await request("/api/profiles/celeb/follow", { method: "POST" });
    await request("/api/profiles/dave/follow", { method: "POST" });

    await request("/api/profiles/celeb/follow", { method: "DELETE" });

    expect(await isFollowing(user.id, dave.user.id)).toBe(true);
  });

  it("ほかの人のフォローは解除しない", async () => {
    const celeb = await createSession(database, { username: "celeb" });
    const alice = await signedIn("alice");
    const bob = await signedIn("bob");
    await alice.request("/api/profiles/celeb/follow", { method: "POST" });
    await bob.request("/api/profiles/celeb/follow", { method: "POST" });

    await alice.request("/api/profiles/celeb/follow", { method: "DELETE" });

    expect(await isFollowing(bob.user.id, celeb.user.id)).toBe(true);
  });

  it("フォローしていなくても、エラーにせず following を false にして返す", async () => {
    await createSession(database, { username: "celeb" });
    const { request } = await signedIn("alice");

    const res = await request("/api/profiles/celeb/follow", {
      method: "DELETE",
    });

    expect(res.status).toBe(200);
    expect((await res.json()).profile.following).toBe(false);
  });

  it("いないユーザーなら 404 を返す", async () => {
    const { request } = await signedIn("alice");

    const res = await request("/api/profiles/unknown-user/follow", {
      method: "DELETE",
    });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ errors: { profile: ["not found"] } });
  });

  it("いないユーザーでも、セッションがなければ 404 より先に 401 を返す", async () => {
    const request = createClient({ app, origin: appOrigin });

    const res = await request("/api/profiles/unknown-user/follow", {
      method: "DELETE",
    });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
  });

  it("セッションがなければ 401 を返し、解除しない", async () => {
    const celeb = await createSession(database, { username: "celeb" });
    const { user, request } = await signedIn("alice");
    await request("/api/profiles/celeb/follow", { method: "POST" });
    const anonymous = createClient({ app, origin: appOrigin });

    const res = await anonymous("/api/profiles/celeb/follow", {
      method: "DELETE",
    });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
    expect(await isFollowing(user.id, celeb.user.id)).toBe(true);
  });

  it.each([
    ["Origin が違う", { origin: "http://evil.example" }],
    ["Origin がない", {}],
  ])("%s なら 403 を返し、解除しない（QS-07）", async (_, originHeader) => {
    const celeb = await createSession(database, { username: "celeb" });
    const { user, sessionId, request } = await signedIn("alice");
    await request("/api/profiles/celeb/follow", { method: "POST" });
    // Origin を自分で決めるので、Origin を付けないクライアントで呼ぶ
    const withoutOrigin = createClient({ app, sessionId });

    const res = await withoutOrigin("/api/profiles/celeb/follow", {
      method: "DELETE",
      headers: originHeader,
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ errors: { origin: ["is invalid"] } });
    expect(await isFollowing(user.id, celeb.user.id)).toBe(true);
  });
});
