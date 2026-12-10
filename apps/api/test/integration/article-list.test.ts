import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import * as schema from "../../src/db/schema.ts";
import { createArticle } from "../../src/modules/articles/transaction-scripts/create-article.ts";
import {
  listArticles,
  listFeed,
} from "../../src/modules/articles/transaction-scripts/list-articles.ts";
import { createTestDatabase, type TestDatabase } from "../support/db.ts";
import { createSession, type TestUser } from "../support/session.ts";

let testDatabase: TestDatabase;
let database: Database;
let pool: pg.Pool;
let queries: string[];
/** 流れた SQL を queries に記録する drizzle のクライアント */
let countingDb: Database["db"];
let viewer: TestUser;
let author: TestUser;

beforeEach(async () => {
  testDatabase = await createTestDatabase();
  await migrateDatabase(testDatabase.url);
  database = createDatabase(testDatabase.url);
  pool = new pg.Pool({ connectionString: testDatabase.url });
  queries = [];
  countingDb = drizzle(pool, {
    schema,
    logger: { logQuery: (query) => queries.push(query) },
  });
  viewer = (await createSession(database, { username: "viewer" })).user;
  author = (await createSession(database, { username: "author" })).user;
  await database.db
    .insert(schema.follows)
    .values({ followerId: viewer.id, followeeId: author.id });
});

afterEach(async () => {
  await pool.end();
  await database.close();
  await testDatabase.drop();
});

/** フォローされている著者の記事を count 件足し、それぞれにタグと、見ている人のお気に入りを付ける。 */
async function addArticles(count: number): Promise<void> {
  for (let i = 0; i < count; i++) {
    const { slug } = await createArticle(database.db, author.id, {
      title: "Article",
      description: "d",
      body: "b",
      tagList: ["shared", `tag-${i}-${count}`],
    });
    const [row] = await database.db
      .select({ id: schema.articles.id })
      .from(schema.articles)
      .where(eq(schema.articles.slug, slug));
    await database.db
      .insert(schema.favorites)
      .values({ userId: viewer.id, articleId: row!.id });
  }
}

/** fn を呼んだ間に流れた SQL の本数を返す。 */
async function countQueries(fn: () => Promise<unknown>): Promise<number> {
  queries = [];
  await fn();
  return queries.length;
}

describe("記事の一覧とフィードのクエリの数", () => {
  it.each([
    ["一覧", () => listArticles(countingDb, viewer.id, { limit: 20 })],
    [
      "絞り込んだ一覧",
      () =>
        listArticles(countingDb, viewer.id, {
          tag: "shared",
          author: "author",
          favorited: "viewer",
          limit: 20,
        }),
    ],
    ["フィード", () => listFeed(countingDb, viewer.id, { limit: 20 })],
  ])("%s は、記事の件数が増えてもクエリの数が変わらない", async (_, list) => {
    await addArticles(1);
    const withOne = await countQueries(list);

    await addArticles(14);
    const withFifteen = await countQueries(list);
    const result = await list();

    expect(result.articles).toHaveLength(15);
    expect(result.articles[0]).toMatchObject({
      favorited: true,
      favoritesCount: 1,
      author: { following: true },
    });
    expect(withFifteen).toBe(withOne);
  });
});
