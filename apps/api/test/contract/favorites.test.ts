import { and, eq } from "drizzle-orm";
import pino from "pino";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { articles, favorites } from "../../src/db/schema.ts";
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
  username: string,
): Promise<{ user: TestUser; sessionId: string; request: ApiRequest }> {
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

const anonymous = () => createClient({ app, origin: appOrigin });

/** request のユーザーで記事を作り、応答の article を返す。 */
async function createArticle(request: ApiRequest, title = "Favorite Article") {
  const res = await request("/api/articles", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      article: {
        title,
        description: "For favorites",
        body: "Article body",
        tagList: ["dragons"],
      },
    }),
  });
  expect(res.status).toBe(201);
  return (await res.json()).article;
}

const favorite = (request: ApiRequest, slug: string) =>
  request(`/api/articles/${slug}/favorite`, { method: "POST" });

const unfavorite = (request: ApiRequest, slug: string) =>
  request(`/api/articles/${slug}/favorite`, { method: "DELETE" });

/** お気に入りの行を、ユーザーのIDと記事の slug の組で返す。 */
async function favoriteRows() {
  return database.db
    .select({ userId: favorites.userId, slug: articles.slug })
    .from(favorites)
    .innerJoin(articles, eq(articles.id, favorites.articleId));
}

async function hasFavorite(userId: number, slug: string) {
  const rows = await database.db
    .select()
    .from(favorites)
    .innerJoin(articles, eq(articles.id, favorites.articleId))
    .where(and(eq(favorites.userId, userId), eq(articles.slug, slug)));
  return rows.length === 1;
}

describe("POST /api/articles/{slug}/favorite", () => {
  it("お気に入りにして、favorited を true、favoritesCount を 1 にした記事を返す。GET でも同じ値を返す", async () => {
    const { user, request } = await signedIn("alice");
    const created = await createArticle(request);

    const res = await favorite(request, created.slug);

    expect(res.status).toBe(200);
    const expected = {
      article: {
        ...created,
        favorited: true,
        favoritesCount: 1,
      },
    };
    expect(await res.json()).toEqual(expected);
    expect(await hasFavorite(user.id, created.slug)).toBe(true);
    const after = await request(`/api/articles/${created.slug}`);
    expect(await after.json()).toEqual(expected);
  });

  it("お気に入りにしても、記事の updatedAt は変えない", async () => {
    const { request } = await signedIn("alice");
    const created = await createArticle(request);

    const res = await favorite(request, created.slug);

    const { article } = await res.json();
    expect(article.updatedAt).toBe(created.updatedAt);
  });

  it("ほかの人のお気に入りも数え、favorited は見ている人のものにする", async () => {
    const alice = await signedIn("alice");
    const created = await createArticle(alice.request);
    const bob = await signedIn("bob");
    const carol = await signedIn("carol");
    await favorite(bob.request, created.slug);

    const res = await favorite(carol.request, created.slug);

    expect((await res.json()).article).toMatchObject({
      favorited: true,
      favoritesCount: 2,
    });
    const byAuthor = await alice.request(`/api/articles/${created.slug}`);
    expect((await byAuthor.json()).article).toMatchObject({
      favorited: false,
      favoritesCount: 2,
    });
  });

  it("ほかの記事のお気に入りは変えない", async () => {
    const { user, request } = await signedIn("alice");
    const target = await createArticle(request, "Target");
    const other = await createArticle(request, "Other");

    const res = await favorite(request, target.slug);

    expect(res.status).toBe(200);
    expect(await hasFavorite(user.id, target.slug)).toBe(true);
    expect(await hasFavorite(user.id, other.slug)).toBe(false);
    const otherRes = await request(`/api/articles/${other.slug}`);
    expect((await otherRes.json()).article).toMatchObject({
      favorited: false,
      favoritesCount: 0,
    });
  });

  it("すでにお気に入りにしていても、エラーにせず今の状態を返す", async () => {
    const { request } = await signedIn("alice");
    const created = await createArticle(request);
    await favorite(request, created.slug);

    const res = await favorite(request, created.slug);

    expect(res.status).toBe(200);
    expect((await res.json()).article).toMatchObject({
      favorited: true,
      favoritesCount: 1,
    });
  });

  it("お気に入りにした記事は、favorited の絞り込みで引ける（ログインしていてもいなくても）", async () => {
    const { request } = await signedIn("alice");
    const created = await createArticle(request);
    await createArticle(request, "Not favorited");
    await favorite(request, created.slug);
    const summary = Object.fromEntries(
      Object.entries(created).filter(([key]) => key !== "body"),
    );
    const expectedSummary = { ...summary, favoritesCount: 1 };

    const byAnonymous = await createClient({ app })(
      "/api/articles?favorited=alice",
    );
    const bySelf = await request("/api/articles?favorited=alice");

    expect(byAnonymous.status).toBe(200);
    expect(await byAnonymous.json()).toEqual({
      articles: [{ ...expectedSummary, favorited: false }],
      articlesCount: 1,
    });
    expect(bySelf.status).toBe(200);
    expect(await bySelf.json()).toEqual({
      articles: [{ ...expectedSummary, favorited: true }],
      articlesCount: 1,
    });
  });

  it("いない slug なら 404 を返す", async () => {
    const { request } = await signedIn("alice");

    const res = await favorite(request, "unknown-slug");

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ errors: { article: ["not found"] } });
    expect(await favoriteRows()).toEqual([]);
  });

  it("セッションがなければ 401 を返し、お気に入りにしない", async () => {
    const { request } = await signedIn("alice");
    const created = await createArticle(request);

    const res = await favorite(anonymous(), created.slug);

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
    expect(await favoriteRows()).toEqual([]);
  });

  it("いない slug でも、セッションがなければ 404 より先に 401 を返す", async () => {
    const res = await favorite(anonymous(), "unknown-slug");

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
  });

  it.each([
    ["Origin が違う", { origin: "http://evil.example" }],
    ["Origin がない", {}],
  ])(
    "%s なら 403 を返し、お気に入りにしない（QS-07）",
    async (_, originHeader) => {
      const { sessionId, request } = await signedIn("alice");
      const created = await createArticle(request);
      // Origin を自分で決めるので、Origin を付けないクライアントで呼ぶ
      const withoutOrigin = createClient({ app, sessionId });

      const res = await withoutOrigin(
        `/api/articles/${created.slug}/favorite`,
        {
          method: "POST",
          headers: originHeader,
        },
      );

      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ errors: { origin: ["is invalid"] } });
      expect(await favoriteRows()).toEqual([]);
    },
  );
});

describe("DELETE /api/articles/{slug}/favorite", () => {
  it("お気に入りを解除して、favorited を false、favoritesCount を 0 にした記事を返す。GET でも同じ値を返す", async () => {
    const { user, request } = await signedIn("alice");
    const created = await createArticle(request);
    await favorite(request, created.slug);

    const res = await unfavorite(request, created.slug);

    expect(res.status).toBe(200);
    const expected = {
      article: { ...created, favorited: false, favoritesCount: 0 },
    };
    expect(await res.json()).toEqual(expected);
    expect(await hasFavorite(user.id, created.slug)).toBe(false);
    const after = await request(`/api/articles/${created.slug}`);
    expect(await after.json()).toEqual(expected);
  });

  it("ほかの人のお気に入りは解除しない", async () => {
    const alice = await signedIn("alice");
    const created = await createArticle(alice.request);
    const bob = await signedIn("bob");
    await favorite(alice.request, created.slug);
    await favorite(bob.request, created.slug);

    const res = await unfavorite(alice.request, created.slug);

    expect((await res.json()).article).toMatchObject({
      favorited: false,
      favoritesCount: 1,
    });
    expect(await hasFavorite(bob.user.id, created.slug)).toBe(true);
  });

  it("同じ人がほかの記事にしているお気に入りは解除しない", async () => {
    const { user, request } = await signedIn("alice");
    const target = await createArticle(request, "Target");
    const other = await createArticle(request, "Other");
    await favorite(request, target.slug);
    await favorite(request, other.slug);

    await unfavorite(request, target.slug);

    expect(await hasFavorite(user.id, other.slug)).toBe(true);
  });

  it("お気に入りにしていなくても、エラーにせず今の状態を返す", async () => {
    const { request } = await signedIn("alice");
    const created = await createArticle(request);

    const res = await unfavorite(request, created.slug);

    expect(res.status).toBe(200);
    expect((await res.json()).article).toMatchObject({
      favorited: false,
      favoritesCount: 0,
    });
  });

  it("解除した記事は、favorited の絞り込みで引けなくなる", async () => {
    const { request } = await signedIn("alice");
    const created = await createArticle(request);
    await favorite(request, created.slug);
    const before = await request("/api/articles?favorited=alice");
    expect((await before.json()).articlesCount).toBe(1);

    await unfavorite(request, created.slug);

    const res = await request("/api/articles?favorited=alice");
    expect(await res.json()).toEqual({ articles: [], articlesCount: 0 });
  });

  it("いない slug なら 404 を返し、ほかのお気に入りを解除しない", async () => {
    const { user, request } = await signedIn("alice");
    const created = await createArticle(request);
    await favorite(request, created.slug);

    const res = await unfavorite(request, "unknown-slug");

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ errors: { article: ["not found"] } });
    expect(await hasFavorite(user.id, created.slug)).toBe(true);
  });

  it("セッションがなければ 401 を返し、解除しない", async () => {
    const { user, request } = await signedIn("alice");
    const created = await createArticle(request);
    await favorite(request, created.slug);

    const res = await unfavorite(anonymous(), created.slug);

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
    expect(await hasFavorite(user.id, created.slug)).toBe(true);
  });

  it("いない slug でも、セッションがなければ 404 より先に 401 を返す", async () => {
    const res = await unfavorite(anonymous(), "unknown-slug");

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
  });

  it.each([
    ["Origin が違う", { origin: "http://evil.example" }],
    ["Origin がない", {}],
  ])("%s なら 403 を返し、解除しない（QS-07）", async (_, originHeader) => {
    const { user, sessionId, request } = await signedIn("alice");
    const created = await createArticle(request);
    await favorite(request, created.slug);
    // Origin を自分で決めるので、Origin を付けないクライアントで呼ぶ
    const withoutOrigin = createClient({ app, sessionId });

    const res = await withoutOrigin(`/api/articles/${created.slug}/favorite`, {
      method: "DELETE",
      headers: originHeader,
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ errors: { origin: ["is invalid"] } });
    expect(await hasFavorite(user.id, created.slug)).toBe(true);
  });
});
