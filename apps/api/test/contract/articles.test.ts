import { asc, eq } from "drizzle-orm";
import pino from "pino";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { articles, articleTags, favorites, tags } from "../../src/db/schema.ts";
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

function send(method: "POST" | "PUT", body: unknown): RequestInit {
  return {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

const newArticle = {
  title: "Test Article",
  description: "Test description",
  body: "Test body content",
  tagList: ["dragons", "training"],
};

/** request のユーザーで記事を作り、応答の article を返す。 */
async function createArticle(
  request: ApiRequest,
  article: Record<string, unknown> = newArticle,
) {
  const res = await request("/api/articles", send("POST", { article }));
  expect(res.status).toBe(201);
  return (await res.json()).article;
}

/** DB にある記事の行を、タグを position の順に添えて返す。 */
async function articleRows() {
  const rows = await database.db
    .select({
      id: articles.id,
      slug: articles.slug,
      title: articles.title,
      description: articles.description,
      body: articles.body,
      updatedAt: articles.updatedAt,
    })
    .from(articles)
    .orderBy(asc(articles.id));
  return Promise.all(
    rows.map(async (row) => ({
      ...row,
      tagList: (
        await database.db
          .select({ name: tags.name })
          .from(articleTags)
          .innerJoin(tags, eq(tags.id, articleTags.tagId))
          .where(eq(articleTags.articleId, row.id))
          .orderBy(asc(articleTags.position))
      ).map((tag) => tag.name),
    })),
  );
}

/** API が返す日時の形。ミリ秒付きで、JST の時差 +09:00 を付ける。 */
const jstTimestamp = expect.stringMatching(
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}\+09:00$/,
);

/**
 * 作成と更新の時刻を過去にずらし、API が返すはずの JST の日時を返す。
 * 同じミリ秒の中で更新しても updatedAt の変化を確かめられるようにするため。
 */
async function backdate(slug: string) {
  await database.db
    .update(articles)
    .set({
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    })
    .where(eq(articles.slug, slug));
  return "2026-01-01T09:00:00.000+09:00";
}

describe("POST /api/articles", () => {
  it("記事を作って 201 で返す。tagList は指定した順のまま返す", async () => {
    const { request } = await signedIn("alice");

    const res = await request(
      "/api/articles",
      send("POST", { article: newArticle }),
    );

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body).toEqual({
      article: {
        slug: expect.any(String),
        title: "Test Article",
        description: "Test description",
        body: "Test body content",
        tagList: ["dragons", "training"],
        createdAt: jstTimestamp,
        updatedAt: jstTimestamp,
        favorited: false,
        favoritesCount: 0,
        author: { username: "alice", bio: null, following: false },
      },
    });
    const [row] = await articleRows();
    expect(row).toMatchObject({
      slug: body.article.slug,
      title: "Test Article",
      tagList: ["dragons", "training"],
    });
  });

  it("slug はタイトルを小文字のケバブケースにしたものにランダムな文字列を付ける", async () => {
    const { request } = await signedIn("alice");

    const article = await createArticle(request, {
      ...newArticle,
      title: "How to Train Your Dragon!",
    });

    expect(article.slug).toMatch(/^how-to-train-your-dragon-[a-z0-9]{8}$/);
  });

  it("同じタイトルの記事も作れて、別の slug になる", async () => {
    const { request } = await signedIn("alice");

    const first = await createArticle(request, {
      ...newArticle,
      description: "first",
    });
    const second = await createArticle(request, {
      ...newArticle,
      description: "second",
    });

    expect(second.slug).not.toBe(first.slug);
    expect((await articleRows()).map((row) => row.description)).toEqual([
      "first",
      "second",
    ]);
  });

  it("tagList がなければ、タグなしで作る", async () => {
    const { request } = await signedIn("alice");

    const article = await createArticle(request, {
      title: "No tags",
      description: "d",
      body: "b",
    });

    expect(article.tagList).toEqual([]);
  });

  it("tagList の同じ名前は、最初の位置の1つにまとめる", async () => {
    const { request } = await signedIn("alice");

    const article = await createArticle(request, {
      ...newArticle,
      tagList: ["b", "a", "b", " a "],
    });

    expect(article.tagList).toEqual(["b", "a"]);
    expect((await articleRows())[0]!.tagList).toEqual(["b", "a"]);
  });

  it("タグ名は前後の空白だけを除き、大文字と小文字、全角と半角を区別する", async () => {
    const { request } = await signedIn("alice");

    const article = await createArticle(request, {
      ...newArticle,
      tagList: ["  React ", "react", "ＲＥＡＣＴ"],
    });

    expect(article.tagList).toEqual(["React", "react", "ＲＥＡＣＴ"]);
  });

  it("ほかの記事と同じタグ名は、同じタグとして使う", async () => {
    const { request } = await signedIn("alice");

    await createArticle(request, { ...newArticle, tagList: ["shared", "x"] });
    await createArticle(request, { ...newArticle, tagList: ["y", "shared"] });

    expect(
      (await database.db.select({ name: tags.name }).from(tags))
        .map((tag) => tag.name)
        .sort(),
    ).toEqual(["shared", "x", "y"]);
  });

  it("title と description は前後の空白を除き、body は受け取ったまま保存する", async () => {
    const { request } = await signedIn("alice");

    const article = await createArticle(request, {
      title: "  Spaced  ",
      description: " desc ",
      body: "  body\n",
    });

    expect(article).toMatchObject({
      title: "Spaced",
      description: "desc",
      body: "  body\n",
    });
  });

  it.each([
    ["title が空", { ...newArticle, title: "" }, { title: ["can't be blank"] }],
    [
      "description が空",
      { ...newArticle, description: "" },
      { description: ["can't be blank"] },
    ],
    ["body が空", { ...newArticle, body: "" }, { body: ["can't be blank"] }],
    [
      "body が空白だけ",
      { ...newArticle, body: " \n" },
      { body: ["can't be blank"] },
    ],
    [
      "title がない",
      { description: "d", body: "b" },
      { title: ["can't be blank"] },
    ],
    [
      "title が200文字を超える",
      { ...newArticle, title: "a".repeat(201) },
      { title: ["is too long"] },
    ],
    [
      "タグ名が空白だけ",
      { ...newArticle, tagList: ["ok", " "] },
      { tagList: ["can't be blank"] },
    ],
    [
      "タグ名が50文字を超える",
      { ...newArticle, tagList: ["a".repeat(51)] },
      { tagList: ["is too long"] },
    ],
    [
      "タグが10個を超える",
      { ...newArticle, tagList: Array.from({ length: 11 }, (_, i) => `t${i}`) },
      { tagList: ["is too long"] },
    ],
    [
      "tagList が null",
      { ...newArticle, tagList: null },
      { tagList: ["is invalid"] },
    ],
  ])("%s なら 422 を返し、記事を作らない", async (_, article, errors) => {
    const { request } = await signedIn("alice");

    const res = await request("/api/articles", send("POST", { article }));

    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ errors });
    expect(await articleRows()).toEqual([]);
  });

  it("article がなければ 422 を返す", async () => {
    const { request } = await signedIn("alice");

    const res = await request("/api/articles", send("POST", newArticle));

    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({
      errors: { article: ["can't be blank"] },
    });
  });

  it("セッションがなければ 401 を返し、記事を作らない", async () => {
    const request = createClient({ app, origin: appOrigin });

    const res = await request(
      "/api/articles",
      send("POST", { article: newArticle }),
    );

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
    expect(await articleRows()).toEqual([]);
  });

  it.each([
    ["Origin が違う", { origin: "http://evil.example" }],
    ["Origin がない", {}],
  ])("%s なら 403 を返し、記事を作らない（QS-07）", async (_, originHeader) => {
    const { sessionId } = await signedIn("alice");
    // Origin を自分で決めるので、Origin を付けないクライアントで呼ぶ
    const request = createClient({ app, sessionId });

    const res = await request("/api/articles", {
      ...send("POST", { article: newArticle }),
      headers: { "content-type": "application/json", ...originHeader },
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ errors: { origin: ["is invalid"] } });
    expect(await articleRows()).toEqual([]);
  });
});

describe("GET /api/articles/{slug}", () => {
  it("ログインしていなくても記事を返す", async () => {
    const { request } = await signedIn("alice");
    const created = await createArticle(request);
    const anonymous = createClient({ app });

    const res = await anonymous(`/api/articles/${created.slug}`);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ article: created });
  });

  it("見ている人が著者をフォローしていれば、author.following を true にする", async () => {
    const alice = await signedIn("alice");
    const { slug } = await createArticle(alice.request);
    const bob = await signedIn("bob");
    await bob.request("/api/profiles/alice/follow", { method: "POST" });
    const carol = await signedIn("carol");

    const byBob = await bob.request(`/api/articles/${slug}`);
    const byCarol = await carol.request(`/api/articles/${slug}`);
    const byAuthor = await alice.request(`/api/articles/${slug}`);

    expect((await byBob.json()).article.author.following).toBe(true);
    expect((await byCarol.json()).article.author.following).toBe(false);
    expect((await byAuthor.json()).article.author.following).toBe(false);
  });

  it("favoritesCount はお気に入りの数、favorited は見ている人がお気に入りにしているかを返す", async () => {
    const alice = await signedIn("alice");
    const created = await createArticle(alice.request);
    const bob = await signedIn("bob");
    const carol = await signedIn("carol");
    const [row] = await articleRows();
    await database.db.insert(favorites).values([
      { userId: bob.user.id, articleId: row!.id },
      { userId: carol.user.id, articleId: row!.id },
    ]);
    // ほかの記事へのお気に入りは数えない
    await createArticle(alice.request);
    await database.db.insert(favorites).values({
      userId: alice.user.id,
      articleId: (await articleRows())[1]!.id,
    });

    const byBob = (
      await (await bob.request(`/api/articles/${created.slug}`)).json()
    ).article;
    const byAuthor = (
      await (await alice.request(`/api/articles/${created.slug}`)).json()
    ).article;
    const anonymous = (
      await (
        await createClient({ app })(`/api/articles/${created.slug}`)
      ).json()
    ).article;

    expect(byBob).toMatchObject({ favorited: true, favoritesCount: 2 });
    expect(byAuthor).toMatchObject({ favorited: false, favoritesCount: 2 });
    expect(anonymous).toMatchObject({ favorited: false, favoritesCount: 2 });
  });

  it("いない slug なら 404 を返す", async () => {
    const request = createClient({ app });

    const res = await request("/api/articles/unknown-slug");

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ errors: { article: ["not found"] } });
  });

  it("日本語のタイトルの slug も、URL エンコードして引ける", async () => {
    const { request } = await signedIn("alice");
    const created = await createArticle(request, {
      ...newArticle,
      title: "ドラゴンの 育て方",
    });

    const res = await createClient({ app })(
      `/api/articles/${encodeURIComponent(created.slug)}`,
    );

    expect(created.slug).toMatch(/^ドラゴンの-育て方-[a-z0-9]{8}$/);
    expect(res.status).toBe(200);
    expect((await res.json()).article.title).toBe("ドラゴンの 育て方");
  });
});

describe("PUT /api/articles/{slug}", () => {
  it("渡した項目だけを更新し、createdAt を変えずに updatedAt を進める。GET でも同じ値を返す", async () => {
    const { request } = await signedIn("alice");
    const created = await createArticle(request);
    const past = await backdate(created.slug);

    const res = await request(
      `/api/articles/${created.slug}`,
      send("PUT", { article: { body: "Updated body content" } }),
    );

    expect(res.status).toBe(200);
    const { article } = await res.json();
    expect(article).toEqual({
      ...created,
      body: "Updated body content",
      createdAt: past,
      updatedAt: expect.any(String),
    });
    expect(article.updatedAt).not.toBe(past);
    const after = await request(`/api/articles/${created.slug}`);
    expect((await after.json()).article).toEqual(article);
  });

  it("description を更新し、前後の空白を除いて保存する", async () => {
    const { request } = await signedIn("alice");
    const { slug } = await createArticle(request);

    const res = await request(
      `/api/articles/${slug}`,
      send("PUT", { article: { description: "  new desc " } }),
    );

    expect((await res.json()).article.description).toBe("new desc");
  });

  it("title を変えたら slug も作り直し、前の slug では引けなくなる", async () => {
    const { request } = await signedIn("alice");
    const created = await createArticle(request);

    const res = await request(
      `/api/articles/${created.slug}`,
      send("PUT", { article: { title: "Renamed Article" } }),
    );

    expect(res.status).toBe(200);
    const { article } = await res.json();
    expect(article.title).toBe("Renamed Article");
    expect(article.slug).toMatch(/^renamed-article-[a-z0-9]{8}$/);
    expect((await request(`/api/articles/${article.slug}`)).status).toBe(200);
    expect((await request(`/api/articles/${created.slug}`)).status).toBe(404);
  });

  it("今と同じ title を送っても、slug は変えない", async () => {
    const { request } = await signedIn("alice");
    const created = await createArticle(request);

    const res = await request(
      `/api/articles/${created.slug}`,
      send("PUT", { article: { title: ` ${newArticle.title} ` } }),
    );

    expect((await res.json()).article.slug).toBe(created.slug);
  });

  it("tagList を省略したら、タグを変えない", async () => {
    const { request } = await signedIn("alice");
    const { slug } = await createArticle(request);

    const res = await request(
      `/api/articles/${slug}`,
      send("PUT", { article: { body: "Body without touching tags" } }),
    );

    expect((await res.json()).article.tagList).toEqual(["dragons", "training"]);
  });

  it("tagList を指定したら、指定した順で丸ごと置き換える", async () => {
    const { request } = await signedIn("alice");
    const { slug } = await createArticle(request);

    const res = await request(
      `/api/articles/${slug}`,
      send("PUT", { article: { tagList: ["training", "new", "new"] } }),
    );

    expect((await res.json()).article.tagList).toEqual(["training", "new"]);
    expect((await articleRows())[0]!.tagList).toEqual(["training", "new"]);
  });

  it("tagList だけを更新しても、updatedAt を進める", async () => {
    const { request } = await signedIn("alice");
    const { slug } = await createArticle(request);
    const past = await backdate(slug);

    const res = await request(
      `/api/articles/${slug}`,
      send("PUT", { article: { tagList: ["new"] } }),
    );

    const { article } = await res.json();
    expect(article.tagList).toEqual(["new"]);
    expect(article.updatedAt).not.toBe(past);
  });

  it("空の tagList を指定したら、タグをすべて外す", async () => {
    const { request } = await signedIn("alice");
    const { slug } = await createArticle(request);

    const res = await request(
      `/api/articles/${slug}`,
      send("PUT", { article: { tagList: [] } }),
    );

    expect(res.status).toBe(200);
    expect((await res.json()).article.tagList).toEqual([]);
    const after = await request(`/api/articles/${slug}`);
    expect((await after.json()).article.tagList).toEqual([]);
  });

  it("タグを外しても、ほかの記事のタグは変えない", async () => {
    const { request } = await signedIn("alice");
    const first = await createArticle(request);
    await createArticle(request);

    await request(
      `/api/articles/${first.slug}`,
      send("PUT", { article: { tagList: [] } }),
    );

    expect((await articleRows()).map((row) => row.tagList)).toEqual([
      [],
      ["dragons", "training"],
    ]);
  });

  it.each([
    ["tagList が null", { tagList: null }, { tagList: ["is invalid"] }],
    ["title が空白だけ", { title: "  " }, { title: ["can't be blank"] }],
    ["body が空", { body: "" }, { body: ["can't be blank"] }],
    [
      "description が500文字を超える",
      { description: "a".repeat(501) },
      { description: ["is too long"] },
    ],
    ["項目が1つもない", {}, { article: ["can't be blank"] }],
    [
      "更新できない項目（slug）しかない",
      { slug: "custom-slug" },
      { article: ["can't be blank"] },
    ],
  ])("%s なら 422 を返し、変えない", async (_, changes, errors) => {
    const { request } = await signedIn("alice");
    const { slug } = await createArticle(request);
    const before = await articleRows();

    const res = await request(
      `/api/articles/${slug}`,
      send("PUT", { article: changes }),
    );

    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ errors });
    expect(await articleRows()).toEqual(before);
  });

  it("いない slug なら 404 を返す", async () => {
    const { request } = await signedIn("alice");

    const res = await request(
      "/api/articles/unknown-slug",
      send("PUT", { article: { body: "test" } }),
    );

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ errors: { article: ["not found"] } });
  });

  it.each([
    ["body", { body: "hijacked" }],
    ["title", { title: "Hijacked" }],
    ["tagList", { tagList: ["hijacked"] }],
  ])(
    "他人の記事の %s を更新しようとすると 403 を返し、変えない（QS-04）",
    async (_, changes) => {
      const alice = await signedIn("alice");
      const { slug } = await createArticle(alice.request);
      const before = await articleRows();
      const bob = await signedIn("bob");

      const res = await bob.request(
        `/api/articles/${slug}`,
        send("PUT", { article: changes }),
      );

      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ errors: { article: ["forbidden"] } });
      expect(await articleRows()).toEqual(before);
    },
  );

  it("いない slug でも、セッションがなければ 404 より先に 401 を返す", async () => {
    const request = createClient({ app, origin: appOrigin });

    const res = await request(
      "/api/articles/some-slug",
      send("PUT", { article: { body: "test" } }),
    );

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
  });

  it("セッションがなければ 401 を返し、変えない", async () => {
    const { request } = await signedIn("alice");
    const { slug } = await createArticle(request);
    const before = await articleRows();
    const anonymous = createClient({ app, origin: appOrigin });

    const res = await anonymous(
      `/api/articles/${slug}`,
      send("PUT", { article: { body: "test" } }),
    );

    expect(res.status).toBe(401);
    expect(await articleRows()).toEqual(before);
  });

  it.each([
    ["Origin が違う", { origin: "http://evil.example" }],
    ["Origin がない", {}],
  ])("%s なら 403 を返し、変えない（QS-07）", async (_, originHeader) => {
    const { sessionId, request } = await signedIn("alice");
    const { slug } = await createArticle(request);
    const before = await articleRows();
    // Origin を自分で決めるので、Origin を付けないクライアントで呼ぶ
    const withoutOrigin = createClient({ app, sessionId });

    const res = await withoutOrigin(`/api/articles/${slug}`, {
      ...send("PUT", { article: { body: "test" } }),
      headers: { "content-type": "application/json", ...originHeader },
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ errors: { origin: ["is invalid"] } });
    expect(await articleRows()).toEqual(before);
  });
});

describe("DELETE /api/articles/{slug}", () => {
  it("記事を削除して 204 を返し、GET は 404 になる。ほかの記事は消さない", async () => {
    const { request } = await signedIn("alice");
    const target = await createArticle(request);
    const other = await createArticle(request);

    const res = await request(`/api/articles/${target.slug}`, {
      method: "DELETE",
    });

    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    const after = await request(`/api/articles/${target.slug}`);
    expect(after.status).toBe(404);
    expect(await after.json()).toEqual({ errors: { article: ["not found"] } });
    expect((await articleRows()).map((row) => row.slug)).toEqual([other.slug]);
  });

  it("記事のタグの付け替えの行とお気に入りも消し、タグそのものは残す", async () => {
    const alice = await signedIn("alice");
    const { slug } = await createArticle(alice.request);
    const bob = await signedIn("bob");
    const [row] = await articleRows();
    await database.db
      .insert(favorites)
      .values({ userId: bob.user.id, articleId: row!.id });

    await alice.request(`/api/articles/${slug}`, { method: "DELETE" });

    expect(await database.db.select().from(articleTags)).toEqual([]);
    expect(await database.db.select().from(favorites)).toEqual([]);
    expect(
      await database.db.select({ name: tags.name }).from(tags),
    ).toHaveLength(2);
  });

  it("いない slug なら 404 を返す", async () => {
    const { request } = await signedIn("alice");

    const res = await request("/api/articles/unknown-slug", {
      method: "DELETE",
    });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ errors: { article: ["not found"] } });
  });

  it("他人の記事を削除しようとすると 403 を返し、消さない（QS-04）", async () => {
    const alice = await signedIn("alice");
    const { slug } = await createArticle(alice.request);
    const before = await articleRows();
    const bob = await signedIn("bob");

    const res = await bob.request(`/api/articles/${slug}`, {
      method: "DELETE",
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ errors: { article: ["forbidden"] } });
    expect(await articleRows()).toEqual(before);
  });

  it("いない slug でも、セッションがなければ 404 より先に 401 を返す", async () => {
    const request = createClient({ app, origin: appOrigin });

    const res = await request("/api/articles/some-slug", { method: "DELETE" });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
  });

  it("セッションがなければ 401 を返し、消さない", async () => {
    const { request } = await signedIn("alice");
    const { slug } = await createArticle(request);
    const anonymous = createClient({ app, origin: appOrigin });

    const res = await anonymous(`/api/articles/${slug}`, { method: "DELETE" });

    expect(res.status).toBe(401);
    expect(await articleRows()).toHaveLength(1);
  });

  it.each([
    ["Origin が違う", { origin: "http://evil.example" }],
    ["Origin がない", {}],
  ])("%s なら 403 を返し、消さない（QS-07）", async (_, originHeader) => {
    const { sessionId, request } = await signedIn("alice");
    const { slug } = await createArticle(request);
    // Origin を自分で決めるので、Origin を付けないクライアントで呼ぶ
    const withoutOrigin = createClient({ app, sessionId });

    const res = await withoutOrigin(`/api/articles/${slug}`, {
      method: "DELETE",
      headers: originHeader,
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ errors: { origin: ["is invalid"] } });
    expect(await articleRows()).toHaveLength(1);
  });
});
