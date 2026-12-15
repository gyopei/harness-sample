import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { seedDatabase } from "../../seed/seed.ts";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { listArticles } from "../../src/modules/articles/transaction-scripts/list-articles.ts";
import { listComments } from "../../src/modules/comments/transaction-scripts/list-comments.ts";
import { listTags } from "../../src/modules/tags/transaction-scripts/list-tags.ts";
import { createTestDatabase, type TestDatabase } from "../support/db.ts";

let testDatabase: TestDatabase;
let database: Database;

beforeEach(async () => {
  testDatabase = await createTestDatabase();
  await migrateDatabase(testDatabase.url);
  database = createDatabase(testDatabase.url);
});

afterEach(async () => {
  await database.close();
  await testDatabase.drop();
});

/** ホームの Global Feed と同じ読み方で、新しい順に記事を読む。 */
function readGlobalFeed() {
  return listArticles(database.db, null, { limit: 100 });
}

describe("シードデータ", () => {
  it("空の DB に入れると、ホームの1ページ（10件）より多くの記事が並び、タグとコメントも読める", async () => {
    await seedDatabase(database.db);

    const feed = await readGlobalFeed();
    expect(feed.articlesCount).toBeGreaterThan(10);
    expect(new Set(feed.articles.map((a) => a.author.username)).size).toBe(3);
    expect(await listTags(database.db)).not.toEqual([]);

    const withComments = await Promise.all(
      feed.articles.map((a) => listComments(database.db, a.slug, null)),
    );
    expect(withComments.flat().length).toBeGreaterThan(0);
  });

  it("2回入れても、記事は増えない", async () => {
    await seedDatabase(database.db);
    const first = await readGlobalFeed();

    await seedDatabase(database.db);
    const second = await readGlobalFeed();

    expect(second.articlesCount).toBe(first.articlesCount);
  });
});
