import { eq } from "drizzle-orm";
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
): Promise<{ user: TestUser; request: ApiRequest }> {
  const created = await createSession(database, { username });
  return {
    user: created.user,
    request: createClient({
      app,
      sessionId: created.sessionId,
      origin: appOrigin,
    }),
  };
}

const anonymous = () => createClient({ app });

/** request のユーザーで記事を作り、応答の article を返す。 */
async function createArticle(
  request: ApiRequest,
  article: { title?: string; tagList?: string[] } = {},
) {
  const res = await request("/api/articles", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      article: {
        title: article.title ?? "Article",
        description: "Test description",
        body: "Test body content",
        tagList: article.tagList ?? [],
      },
    }),
  });
  expect(res.status).toBe(201);
  return (await res.json()).article;
}

/** 一覧を取り、ステータスと本文を返す。 */
async function list(request: ApiRequest, path: string) {
  const res = await request(path);
  return { status: res.status, body: await res.json() };
}

/** 一覧の記事は、単体の記事から body を除いたもの */
function summaryOf(article: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(article).filter(([key]) => key !== "body"),
  );
}

describe("GET /api/articles", () => {
  it("ログインしていなくても、記事を新しい順に body を除いて返し、件数を添える", async () => {
    const { request } = await signedIn("alice");
    const first = await createArticle(request, {
      title: "First",
      tagList: ["dragons", "training"],
    });
    const second = await createArticle(request, { title: "Second" });

    const { status, body } = await list(anonymous(), "/api/articles");

    expect(status).toBe(200);
    expect(body).toEqual({
      articles: [summaryOf(second), summaryOf(first)],
      articlesCount: 2,
    });
  });

  it("記事がなければ、空の一覧と件数 0 を返す", async () => {
    const { status, body } = await list(anonymous(), "/api/articles");

    expect(status).toBe(200);
    expect(body).toEqual({ articles: [], articlesCount: 0 });
  });

  it("作成の時刻が同じなら、あとに作った記事（ID の大きいもの）を先に返す", async () => {
    const { request } = await signedIn("alice");
    const first = await createArticle(request, { title: "First" });
    const second = await createArticle(request, { title: "Second" });
    const same = new Date("2026-01-01T00:00:00.000Z");
    await database.db.update(articles).set({ createdAt: same });

    const { body } = await list(anonymous(), "/api/articles");

    expect(body.articles.map((a: { slug: string }) => a.slug)).toEqual([
      second.slug,
      first.slug,
    ]);
  });

  it("記事の日時は、ミリ秒付きで +09:00 を付けた JST で返す", async () => {
    const { request } = await signedIn("alice");
    const article = await createArticle(request);
    await database.db
      .update(articles)
      .set({
        createdAt: new Date("2026-12-31T15:30:00.000Z"),
        updatedAt: new Date("2026-12-31T15:30:00.123Z"),
      })
      .where(eq(articles.slug, article.slug));

    const { body } = await list(anonymous(), "/api/articles");

    expect(body.articles[0]).toMatchObject({
      createdAt: "2027-01-01T00:30:00.000+09:00",
      updatedAt: "2027-01-01T00:30:00.123+09:00",
    });
  });

  it("並び順は作成の時刻で決め、更新の時刻と ID には依らない", async () => {
    const { request } = await signedIn("alice");
    const older = await createArticle(request, { title: "Older" });
    const newer = await createArticle(request, { title: "Newer" });
    await request(`/api/articles/${older.slug}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ article: { body: "updated" } }),
    });

    const afterUpdate = await list(anonymous(), "/api/articles");
    await database.db
      .update(articles)
      .set({ createdAt: new Date("2099-01-01T00:00:00.000Z") })
      .where(eq(articles.slug, older.slug));
    const afterBackdating = await list(anonymous(), "/api/articles");

    const slugs = (body: { articles: { slug: string }[] }) =>
      body.articles.map((a) => a.slug);
    expect(slugs(afterUpdate.body)).toEqual([newer.slug, older.slug]);
    expect(slugs(afterBackdating.body)).toEqual([older.slug, newer.slug]);
  });

  it("author で、そのユーザーの記事だけに絞る", async () => {
    const alice = await signedIn("alice");
    const bob = await signedIn("bob");
    const byAlice = await createArticle(alice.request, { title: "By Alice" });
    await createArticle(bob.request, { title: "By Bob" });

    const { body } = await list(anonymous(), "/api/articles?author=alice");

    expect(body).toEqual({ articles: [summaryOf(byAlice)], articlesCount: 1 });
  });

  it("tag で、そのタグを持つ記事だけに絞る", async () => {
    const { request } = await signedIn("alice");
    const tagged = await createArticle(request, {
      title: "Tagged",
      tagList: ["dragons", "x"],
    });
    await createArticle(request, { title: "Other", tagList: ["training"] });
    await createArticle(request, { title: "None" });

    const { body } = await list(anonymous(), "/api/articles?tag=dragons");

    expect(body).toEqual({ articles: [summaryOf(tagged)], articlesCount: 1 });
  });

  it("tag は大文字と小文字を区別する", async () => {
    const { request } = await signedIn("alice");
    await createArticle(request, { tagList: ["React"] });

    const { body } = await list(anonymous(), "/api/articles?tag=react");

    expect(body).toEqual({ articles: [], articlesCount: 0 });
  });

  it("favorited で、そのユーザーがお気に入りにした記事だけに絞る", async () => {
    const alice = await signedIn("alice");
    const bob = await signedIn("bob");
    const carol = await signedIn("carol");
    const liked = await createArticle(alice.request, { title: "Liked" });
    await createArticle(alice.request, { title: "Not liked" });
    const likedByCarol = await createArticle(alice.request, {
      title: "Carol",
    });
    const rows = await database.db
      .select({ id: articles.id, slug: articles.slug })
      .from(articles);
    const idOf = (slug: string) => rows.find((row) => row.slug === slug)!.id;
    await database.db.insert(favorites).values([
      { userId: bob.user.id, articleId: idOf(liked.slug) },
      { userId: carol.user.id, articleId: idOf(likedByCarol.slug) },
    ]);

    const { body } = await list(anonymous(), "/api/articles?favorited=bob");

    expect(body.articlesCount).toBe(1);
    expect(body.articles).toEqual([{ ...summaryOf(liked), favoritesCount: 1 }]);
  });

  it("条件を重ねたら、すべてに合う記事だけを返す", async () => {
    const alice = await signedIn("alice");
    const bob = await signedIn("bob");
    const match = await createArticle(alice.request, {
      title: "Match",
      tagList: ["dragons"],
    });
    await createArticle(alice.request, { title: "Other tag", tagList: ["x"] });
    await createArticle(bob.request, { title: "Bob", tagList: ["dragons"] });

    const { body } = await list(
      anonymous(),
      "/api/articles?author=alice&tag=dragons",
    );

    expect(body).toEqual({ articles: [summaryOf(match)], articlesCount: 1 });
  });

  it.each(["author=nobody", "tag=nothing", "favorited=nobody"])(
    "%s に合う記事がなければ、空の一覧と件数 0 を返す",
    async (query) => {
      const { request } = await signedIn("alice");
      await createArticle(request);

      const { status, body } = await list(
        anonymous(),
        `/api/articles?${query}`,
      );

      expect(status).toBe(200);
      expect(body).toEqual({ articles: [], articlesCount: 0 });
    },
  );

  it("favorited と author.following は、見ている人から見た値にする", async () => {
    const alice = await signedIn("alice");
    const bob = await signedIn("bob");
    const created = await createArticle(alice.request);
    await bob.request("/api/profiles/alice/follow", { method: "POST" });
    const [row] = await database.db.select({ id: articles.id }).from(articles);
    await database.db
      .insert(favorites)
      .values({ userId: bob.user.id, articleId: row!.id });

    const byBob = await list(bob.request, "/api/articles");
    const byAlice = await list(alice.request, "/api/articles");
    const byAnonymous = await list(anonymous(), "/api/articles");

    expect(byBob.body.articles).toEqual([
      {
        ...summaryOf(created),
        favorited: true,
        favoritesCount: 1,
        author: { ...created.author, following: true },
      },
    ]);
    for (const other of [byAlice, byAnonymous]) {
      expect(other.body.articles[0]).toMatchObject({
        favorited: false,
        favoritesCount: 1,
        author: { following: false },
      });
    }
  });

  it("limit で件数を絞り、articlesCount はページングの前の件数を返す", async () => {
    const { request } = await signedIn("alice");
    const first = await createArticle(request, { title: "First" });
    const second = await createArticle(request, { title: "Second" });

    const page1 = await list(anonymous(), "/api/articles?author=alice&limit=1");
    const page2 = await list(
      anonymous(),
      "/api/articles?author=alice&limit=1&offset=1",
    );
    const beyond = await list(anonymous(), "/api/articles?limit=1&offset=2");

    expect(page1.body).toEqual({
      articles: [summaryOf(second)],
      articlesCount: 2,
    });
    expect(page2.body).toEqual({
      articles: [summaryOf(first)],
      articlesCount: 2,
    });
    expect(beyond.body).toEqual({ articles: [], articlesCount: 2 });
  });

  it("limit を省いたら 20 件まで返す。limit は 20 まで受け付ける", async () => {
    const { user } = await signedIn("alice");
    await database.db.insert(articles).values(
      Array.from({ length: 21 }, (_, i) => ({
        slug: `article-${i}`,
        title: `Article ${i}`,
        description: "d",
        body: "b",
        authorId: user.id,
      })),
    );

    const omitted = await list(anonymous(), "/api/articles");
    const max = await list(anonymous(), "/api/articles?limit=20");

    expect(omitted.body.articles).toHaveLength(20);
    expect(omitted.body.articlesCount).toBe(21);
    expect(max.body.articles).toHaveLength(20);
  });

  it.each([
    ["limit=21", { limit: ["is invalid"] }],
    ["limit=0", { limit: ["is invalid"] }],
    ["limit=abc", { limit: ["is invalid"] }],
    ["limit=1.5", { limit: ["is invalid"] }],
    ["limit=", { limit: ["can't be blank"] }],
    ["tag=", { tag: ["can't be blank"] }],
    ["offset=-1", { offset: ["is invalid"] }],
    ["offset=", { offset: ["can't be blank"] }],
  ])("%s なら 422 を返す", async (query, errors) => {
    const { status, body } = await list(anonymous(), `/api/articles?${query}`);

    expect(status).toBe(422);
    expect(body).toEqual({ errors });
  });

  it("セッションが無効なら 401 を返す", async () => {
    const request = createClient({ app, sessionId: "not-a-session" });

    const { status, body } = await list(request, "/api/articles");

    expect(status).toBe(401);
    expect(body).toEqual({ errors: { session: ["is invalid"] } });
  });
});

describe("GET /api/articles/feed", () => {
  it("フォローしている人がいなければ、空の一覧と件数 0 を返す", async () => {
    const { request } = await signedIn("alice");

    const { status, body } = await list(request, "/api/articles/feed");

    expect(status).toBe(200);
    expect(body).toEqual({ articles: [], articlesCount: 0 });
  });

  it("フォローしている人の記事だけを、新しい順に返す。自分とフォローしていない人の記事は返さない", async () => {
    const main = await signedIn("main");
    const celeb = await signedIn("celeb");
    const stranger = await signedIn("stranger");
    await main.request("/api/profiles/celeb/follow", { method: "POST" });
    const first = await createArticle(celeb.request, { title: "Feed 1" });
    await createArticle(stranger.request, { title: "Stranger" });
    await createArticle(main.request, { title: "Mine" });
    const second = await createArticle(celeb.request, { title: "Feed 2" });

    const { status, body } = await list(main.request, "/api/articles/feed");

    const following = (article: Record<string, unknown>) => ({
      ...summaryOf(article),
      author: { username: "celeb", bio: null, following: true },
    });
    expect(status).toBe(200);
    expect(body).toEqual({
      articles: [following(second), following(first)],
      articlesCount: 2,
    });
  });

  it("フォローを解除したら、その人の記事を返さない", async () => {
    const main = await signedIn("main");
    const celeb = await signedIn("celeb");
    await main.request("/api/profiles/celeb/follow", { method: "POST" });
    await createArticle(celeb.request);
    await main.request("/api/profiles/celeb/follow", { method: "DELETE" });

    const { body } = await list(main.request, "/api/articles/feed");

    expect(body).toEqual({ articles: [], articlesCount: 0 });
  });

  it("ほかの人のフォローは、自分のフィードに入れない", async () => {
    const main = await signedIn("main");
    const other = await signedIn("other");
    const celeb = await signedIn("celeb");
    await other.request("/api/profiles/celeb/follow", { method: "POST" });
    await createArticle(celeb.request);

    const { body } = await list(main.request, "/api/articles/feed");

    expect(body).toEqual({ articles: [], articlesCount: 0 });
  });

  it("limit と offset で件数を絞り、articlesCount はページングの前の件数を返す", async () => {
    const main = await signedIn("main");
    const celeb = await signedIn("celeb");
    await main.request("/api/profiles/celeb/follow", { method: "POST" });
    const first = await createArticle(celeb.request, { title: "Feed 1" });
    const second = await createArticle(celeb.request, { title: "Feed 2" });

    const page1 = await list(main.request, "/api/articles/feed?limit=1");
    const page2 = await list(
      main.request,
      "/api/articles/feed?limit=1&offset=1",
    );

    expect(page1.body.articlesCount).toBe(2);
    expect(page1.body.articles.map((a: { slug: string }) => a.slug)).toEqual([
      second.slug,
    ]);
    expect(page1.body.articles[0].author.following).toBe(true);
    expect(page2.body.articlesCount).toBe(2);
    expect(page2.body.articles.map((a: { slug: string }) => a.slug)).toEqual([
      first.slug,
    ]);
  });

  it.each([
    ["limit=21", { limit: ["is invalid"] }],
    ["offset=-1", { offset: ["is invalid"] }],
  ])("%s なら 422 を返す", async (query, errors) => {
    const { request } = await signedIn("main");

    const { status, body } = await list(request, `/api/articles/feed?${query}`);

    expect(status).toBe(422);
    expect(body).toEqual({ errors });
  });

  it("セッションがなければ 401 を返す", async () => {
    const { status, body } = await list(anonymous(), "/api/articles/feed");

    expect(status).toBe(401);
    expect(body).toEqual({ errors: { session: ["is missing"] } });
  });
});
