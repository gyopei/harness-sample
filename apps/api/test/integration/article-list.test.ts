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
});

afterEach(async () => {
  await pool.end();
  await database.close();
  await testDatabase.drop();
});

/**
 * 記事を count 件足す。著者は記事ごとに別の人にし、見ている人はその全員をフォローする。
 * お気に入りは、見ている人と、記事ごとに別の人が付ける。著者やお気に入りの人ごとに問い合わせる実装も、件数とともにクエリが増えるようにするため。
 */
async function addArticles(count: number): Promise<void> {
  for (let i = 0; i < count; i++) {
    const suffix = `${count}-${i}`;
    const { user: author } = await createSession(database, {
      username: `author-${suffix}`,
    });
    const { user: fan } = await createSession(database, {
      username: `fan-${suffix}`,
    });
    await database.db
      .insert(schema.follows)
      .values({ followerId: viewer.id, followeeId: author.id });
    const { slug } = await createArticle(database.db, author.id, {
      title: "Article",
      description: "d",
      body: "b",
      tagList: ["shared", `tag-${suffix}`],
    });
    const [row] = await database.db
      .select({ id: schema.articles.id })
      .from(schema.articles)
      .where(eq(schema.articles.slug, slug));
    await database.db.insert(schema.favorites).values([
      { userId: viewer.id, articleId: row!.id },
      { userId: fan.id, articleId: row!.id },
    ]);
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
      favoritesCount: 2,
      author: { following: true },
    });
    expect(withFifteen).toBe(withOne);
  });
});
