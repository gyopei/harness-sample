import { asc } from "drizzle-orm";
import pino from "pino";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { comments } from "../../src/db/schema.ts";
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

/** API が返す日時の形。ミリ秒付きで、JST の時差 +09:00 を付ける。 */
const timestamp = expect.stringMatching(
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}\+09:00$/,
);

/** request のユーザーで記事を作り、slug を返す。 */
async function createArticle(request: ApiRequest, title = "Comment Article") {
  const res = await request("/api/articles", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      article: { title, description: "For comments", body: "Article body" },
    }),
  });
  expect(res.status).toBe(201);
  return (await res.json()).article.slug as string;
}

const post = (request: ApiRequest, slug: string, comment: unknown) =>
  request(`/api/articles/${slug}/comments`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ comment }),
  });

/** request のユーザーでコメントを投稿し、応答の comment を返す。 */
async function postComment(request: ApiRequest, slug: string, body: string) {
  const res = await post(request, slug, { body });
  expect(res.status).toBe(201);
  return (await res.json()).comment;
}

const list = (request: ApiRequest, slug: string) =>
  request(`/api/articles/${slug}/comments`);

const remove = (request: ApiRequest, slug: string, id: number | string) =>
  request(`/api/articles/${slug}/comments/${id}`, { method: "DELETE" });

/** DB にあるコメントの行を、ID の順に返す。 */
async function commentRows() {
  return database.db
    .select({
      id: comments.id,
      articleId: comments.articleId,
      authorId: comments.authorId,
      body: comments.body,
    })
    .from(comments)
    .orderBy(asc(comments.id));
}

describe("POST /api/articles/{slug}/comments", () => {
  it("コメントを作って 201 で返す", async () => {
    const { user, request } = await signedIn("alice");
    const slug = await createArticle(request);

    const res = await post(request, slug, { body: "Test comment body" });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body).toEqual({
      comment: {
        id: expect.any(Number),
        body: "Test comment body",
        createdAt: timestamp,
        updatedAt: timestamp,
        author: { username: "alice", bio: null, following: false },
      },
    });
    expect(Number.isInteger(body.comment.id)).toBe(true);
    expect(await commentRows()).toEqual([
      {
        id: body.comment.id,
        articleId: expect.any(Number),
        authorId: user.id,
        body: "Test comment body",
      },
    ]);
  });

  it("body は前後の空白も改行も、受け取ったまま保存する", async () => {
    const { request } = await signedIn("alice");
    const slug = await createArticle(request);

    const comment = await postComment(request, slug, "  line 1\nline 2\n");

    expect(comment.body).toBe("  line 1\nline 2\n");
    expect((await commentRows())[0]!.body).toBe("  line 1\nline 2\n");
  });

  it("他人の記事にもコメントできる。author は投稿した人にする", async () => {
    const alice = await signedIn("alice");
    const slug = await createArticle(alice.request);
    const bob = await signedIn("bob");

    const comment = await postComment(bob.request, slug, "Nice article");

    expect(comment.author).toEqual({
      username: "bob",
      bio: null,
      following: false,
    });
  });

  it.each([
    ["空", { body: "" }, "can't be blank"],
    ["空白だけ", { body: " \n " }, "can't be blank"],
    ["body がない", {}, "can't be blank"],
    ["10000文字を超える", { body: "a".repeat(10001) }, "is too long"],
  ])(
    "body が%sなら 422 を返し、コメントを作らない",
    async (_, comment, message) => {
      const { request } = await signedIn("alice");
      const slug = await createArticle(request);

      const res = await post(request, slug, comment);

      expect(res.status).toBe(422);
      expect(await res.json()).toEqual({ errors: { body: [message] } });
      expect(await commentRows()).toEqual([]);
    },
  );

  it("body がちょうど10000文字なら作る", async () => {
    const { request } = await signedIn("alice");
    const slug = await createArticle(request);

    const res = await post(request, slug, { body: "a".repeat(10000) });

    expect(res.status).toBe(201);
  });

  it("いない slug なら 404 を返す", async () => {
    const { request } = await signedIn("alice");

    const res = await post(request, "unknown-slug", { body: "orphan" });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ errors: { article: ["not found"] } });
    expect(await commentRows()).toEqual([]);
  });

  it("セッションがなければ 401 を返し、コメントを作らない", async () => {
    const { request } = await signedIn("alice");
    const slug = await createArticle(request);

    const res = await post(anonymous(), slug, { body: "test" });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
    expect(await commentRows()).toEqual([]);
  });

  it("いない slug でも、セッションがなければ 404 より先に 401 を返す", async () => {
    const res = await post(anonymous(), "some-slug", { body: "test" });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
  });

  it.each([
    ["Origin が違う", { origin: "http://evil.example" }],
    ["Origin がない", {}],
  ])(
    "%s なら 403 を返し、コメントを作らない（QS-07）",
    async (_, originHeader) => {
      const { sessionId, request } = await signedIn("alice");
      const slug = await createArticle(request);
      // Origin を自分で決めるので、Origin を付けないクライアントで呼ぶ
      const withoutOrigin = createClient({ app, sessionId });

      const res = await withoutOrigin(`/api/articles/${slug}/comments`, {
        method: "POST",
        headers: { "content-type": "application/json", ...originHeader },
        body: JSON.stringify({ comment: { body: "test" } }),
      });

      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ errors: { origin: ["is invalid"] } });
      expect(await commentRows()).toEqual([]);
    },
  );
});

describe("GET /api/articles/{slug}/comments", () => {
  it("記事のコメントを返す（ログインしていてもいなくても）", async () => {
    const { request } = await signedIn("alice");
    const slug = await createArticle(request);
    const created = await postComment(request, slug, "Test comment body");
    const expected = {
      comments: [
        {
          id: created.id,
          body: "Test comment body",
          createdAt: created.createdAt,
          updatedAt: created.updatedAt,
          author: { username: "alice", bio: null, following: false },
        },
      ],
    };

    const bySelf = await list(request, slug);
    const byAnonymous = await list(anonymous(), slug);

    expect(bySelf.status).toBe(200);
    expect(await bySelf.json()).toEqual(expected);
    expect(byAnonymous.status).toBe(200);
    expect(await byAnonymous.json()).toEqual(expected);
  });

  it("コメントがなければ空の配列を返す", async () => {
    const { request } = await signedIn("alice");
    const slug = await createArticle(request);

    const res = await list(request, slug);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ comments: [] });
  });

  it("新しい順に返す", async () => {
    const { request } = await signedIn("alice");
    const slug = await createArticle(request);
    await postComment(request, slug, "First comment");
    await postComment(request, slug, "Second comment");
    await postComment(request, slug, "Third comment");

    const res = await list(request, slug);

    const { comments: listed } = await res.json();
    expect(listed.map((c: { body: string }) => c.body)).toEqual([
      "Third comment",
      "Second comment",
      "First comment",
    ]);
  });

  it("ほかの記事のコメントは返さない", async () => {
    const { request } = await signedIn("alice");
    const target = await createArticle(request, "Target");
    const other = await createArticle(request, "Other");
    await postComment(request, target, "On target");
    await postComment(request, other, "On other");

    const res = await list(request, target);

    const { comments: listed } = await res.json();
    expect(listed.map((c: { body: string }) => c.body)).toEqual(["On target"]);
  });

  it("author.following は見ている人から見た値にする", async () => {
    const alice = await signedIn("alice");
    const slug = await createArticle(alice.request);
    const bob = await signedIn("bob");
    await postComment(bob.request, slug, "By bob");
    const follow = await alice.request("/api/profiles/bob/follow", {
      method: "POST",
    });
    expect(follow.status).toBe(200);

    const byAlice = await list(alice.request, slug);
    const byBob = await list(bob.request, slug);
    const byAnonymous = await list(anonymous(), slug);

    expect((await byAlice.json()).comments[0].author.following).toBe(true);
    expect((await byBob.json()).comments[0].author.following).toBe(false);
    expect((await byAnonymous.json()).comments[0].author.following).toBe(false);
  });

  it("いない slug なら 404 を返す", async () => {
    const res = await list(anonymous(), "unknown-slug");

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ errors: { article: ["not found"] } });
  });
});

describe("DELETE /api/articles/{slug}/comments/{id}", () => {
  it("自分のコメントを消して 204 を返す。一覧からも消える", async () => {
    const { request } = await signedIn("alice");
    const slug = await createArticle(request);
    const { id } = await postComment(request, slug, "Test comment body");

    const res = await remove(request, slug, id);

    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(await commentRows()).toEqual([]);
    const after = await list(request, slug);
    expect(await after.json()).toEqual({ comments: [] });
  });

  it("指定したコメントだけを消し、ほかのコメントは残す", async () => {
    const { request } = await signedIn("alice");
    const slug = await createArticle(request);
    const first = await postComment(request, slug, "First comment");
    const second = await postComment(request, slug, "Second comment");
    const before = await list(request, slug);
    expect((await before.json()).comments).toHaveLength(2);

    const res = await remove(request, slug, first.id);

    expect(res.status).toBe(204);
    const after = await list(request, slug);
    expect(await after.json()).toEqual({ comments: [second] });
  });

  it("他人の記事に付けた自分のコメントも消せる", async () => {
    const alice = await signedIn("alice");
    const slug = await createArticle(alice.request);
    const bob = await signedIn("bob");
    const { id } = await postComment(bob.request, slug, "By bob");

    const res = await remove(bob.request, slug, id);

    expect(res.status).toBe(204);
    expect(await commentRows()).toEqual([]);
  });

  it("他人のコメントを消そうとすると 403 を返し、消さない（QS-04）", async () => {
    const alice = await signedIn("alice");
    const slug = await createArticle(alice.request);
    const created = await postComment(alice.request, slug, "A's comment");
    const before = await commentRows();
    const bob = await signedIn("bob");

    const res = await remove(bob.request, slug, created.id);

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ errors: { comment: ["forbidden"] } });
    expect(await commentRows()).toEqual(before);
    const after = await list(anonymous(), slug);
    expect(await after.json()).toEqual({ comments: [created] });
  });

  it("記事の著者でも、他人のコメントは消せず 403 を返す（QS-04）", async () => {
    const alice = await signedIn("alice");
    const slug = await createArticle(alice.request);
    const bob = await signedIn("bob");
    const { id } = await postComment(bob.request, slug, "By bob");
    const before = await commentRows();

    const res = await remove(alice.request, slug, id);

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ errors: { comment: ["forbidden"] } });
    expect(await commentRows()).toEqual(before);
  });

  it("いない slug なら 404 を返す", async () => {
    const { request } = await signedIn("alice");

    const res = await remove(request, "unknown-slug", 99999);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ errors: { article: ["not found"] } });
  });

  it("記事はあってもコメントがなければ 404 を返す", async () => {
    const { request } = await signedIn("alice");
    const slug = await createArticle(request);

    const res = await remove(request, slug, 99999);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ errors: { comment: ["not found"] } });
  });

  it("ほかの記事のコメントの ID なら 404 を返し、消さない", async () => {
    const { request } = await signedIn("alice");
    const target = await createArticle(request, "Target");
    const other = await createArticle(request, "Other");
    const { id } = await postComment(request, other, "On other");
    const before = await commentRows();

    const res = await remove(request, target, id);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ errors: { comment: ["not found"] } });
    expect(await commentRows()).toEqual(before);
  });

  it("ID が DB の整数の範囲を超えていれば、500 でなく 404 を返す", async () => {
    const { request } = await signedIn("alice");
    const slug = await createArticle(request);

    const res = await remove(request, slug, 2147483648);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ errors: { comment: ["not found"] } });
  });

  it.each([["abc"], ["1.5"]])(
    "ID が整数でない（%s）なら 422 を返す",
    async (id) => {
      const { request } = await signedIn("alice");
      const slug = await createArticle(request);

      const res = await remove(request, slug, id);

      expect(res.status).toBe(422);
      expect(await res.json()).toEqual({ errors: { id: ["is invalid"] } });
    },
  );

  it("セッションがなければ 401 を返し、消さない", async () => {
    const { request } = await signedIn("alice");
    const slug = await createArticle(request);
    const { id } = await postComment(request, slug, "Test comment body");
    const before = await commentRows();

    const res = await remove(anonymous(), slug, id);

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
    expect(await commentRows()).toEqual(before);
  });

  it("いない slug でも、セッションがなければ 404 より先に 401 を返す", async () => {
    const res = await remove(anonymous(), "some-slug", 1);

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ errors: { session: ["is missing"] } });
  });

  it.each([
    ["Origin が違う", { origin: "http://evil.example" }],
    ["Origin がない", {}],
  ])("%s なら 403 を返し、消さない（QS-07）", async (_, originHeader) => {
    const { sessionId, request } = await signedIn("alice");
    const slug = await createArticle(request);
    const { id } = await postComment(request, slug, "Test comment body");
    const before = await commentRows();
    // Origin を自分で決めるので、Origin を付けないクライアントで呼ぶ
    const withoutOrigin = createClient({ app, sessionId });

    const res = await withoutOrigin(`/api/articles/${slug}/comments/${id}`, {
      method: "DELETE",
      headers: originHeader,
    });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ errors: { origin: ["is invalid"] } });
    expect(await commentRows()).toEqual(before);
  });
});
