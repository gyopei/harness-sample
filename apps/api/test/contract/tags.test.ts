import { asc } from "drizzle-orm";
import pino from "pino";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { tags } from "../../src/db/schema.ts";
import { createApp } from "../../src/http/app.ts";
import { createClient, type ApiRequest } from "../support/client.ts";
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

/** ログインした alice のクライアントを返す。 */
async function signedIn(username = "alice"): Promise<ApiRequest> {
  const { sessionId } = await createSession(database, { username });
  return createClient({ app, sessionId, origin: appOrigin });
}

const anonymous = () => createClient({ app });

/** request のユーザーで、tagList のタグを付けた記事を作り、slug を返す。 */
async function createArticle(request: ApiRequest, tagList: string[]) {
  const res = await request("/api/articles", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      article: {
        title: "Tag Article",
        description: "For tags",
        body: "Article body",
        tagList,
      },
    }),
  });
  expect(res.status).toBe(201);
  return (await res.json()).article.slug as string;
}

async function getTags(request: ApiRequest = anonymous()) {
  const res = await request("/api/tags");
  expect(res.status).toBe(200);
  return res.json();
}

/** DB にあるタグの行の名前を、名前の順に返す。 */
async function tagRows() {
  const rows = await database.db
    .select({ name: tags.name })
    .from(tags)
    .orderBy(asc(tags.name));
  return rows.map((row) => row.name);
}

describe("GET /api/tags", () => {
  it("記事で使われているタグを返す（ログインしていなくても）", async () => {
    const request = await signedIn();
    await createArticle(request, ["dragons", "training"]);

    const body = await getTags();

    expect(body).toEqual({ tags: ["dragons", "training"] });
  });

  it("ログインしていても同じ一覧を返す", async () => {
    const request = await signedIn();
    await createArticle(request, ["dragons", "training"]);

    expect(await getTags(request)).toEqual(await getTags());
  });

  it("タグがなければ空の配列を返す", async () => {
    expect(await getTags()).toEqual({ tags: [] });
  });

  it("使われている記事の数が多い順に返し、数が同じなら名前の順にする", async () => {
    const alice = await signedIn("alice");
    const bob = await signedIn("bob");
    await createArticle(alice, ["c", "b", "a"]);
    await createArticle(alice, ["b", "z"]);
    await createArticle(bob, ["b", "z"]);

    const body = await getTags();

    expect(body).toEqual({ tags: ["b", "z", "a", "c"] });
  });

  it("数が同じなら、名前の文字コードの順にする（大文字は小文字より前）", async () => {
    const request = await signedIn();
    await createArticle(request, ["a", "B", "_", "b"]);

    const body = await getTags();

    expect(body).toEqual({ tags: ["B", "_", "a", "b"] });
  });

  it("件数は絞らない", async () => {
    const request = await signedIn();
    const names = Array.from(
      { length: 25 },
      (_, i) => `tag-${String(i).padStart(2, "0")}`,
    );
    for (let i = 0; i < names.length; i += 10) {
      await createArticle(request, names.slice(i, i + 10));
    }

    const body = await getTags();

    expect(body).toEqual({ tags: names });
  });

  it("記事を消して使われなくなったタグは返さない。タグの行は消さない", async () => {
    const request = await signedIn();
    const slug = await createArticle(request, ["gone", "kept"]);
    await createArticle(request, ["kept"]);

    const res = await request(`/api/articles/${slug}`, { method: "DELETE" });
    expect(res.status).toBe(204);

    expect(await getTags()).toEqual({ tags: ["kept"] });
    expect(await tagRows()).toEqual(["gone", "kept"]);
  });

  it("記事のタグを付け替えて使われなくなったタグは返さない。タグの行は消さない", async () => {
    const request = await signedIn();
    const slug = await createArticle(request, ["old", "kept"]);

    const res = await request(`/api/articles/${slug}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ article: { tagList: ["kept", "new"] } }),
    });
    expect(res.status).toBe(200);

    expect(await getTags()).toEqual({ tags: ["kept", "new"] });
    expect(await tagRows()).toEqual(["kept", "new", "old"]);
  });

  it("使われなくなったタグを、また記事に付けたら返す", async () => {
    const request = await signedIn();
    const slug = await createArticle(request, ["again"]);
    await request(`/api/articles/${slug}`, { method: "DELETE" });
    expect(await getTags()).toEqual({ tags: [] });

    await createArticle(request, ["again"]);

    expect(await getTags()).toEqual({ tags: ["again"] });
  });
});
