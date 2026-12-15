import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { seedDatabase, seedUsers } from "../../seed/seed.ts";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { articles } from "../../src/db/schema.ts";
import { createArticle } from "../../src/modules/articles/transaction-scripts/create-article.ts";
import { signInUser } from "../../src/modules/auth/transaction-scripts/sign-in-user.ts";
import { listArticles } from "../../src/modules/articles/transaction-scripts/list-articles.ts";
import { listComments } from "../../src/modules/comments/transaction-scripts/list-comments.ts";
import { listTags } from "../../src/modules/tags/transaction-scripts/list-tags.ts";
import { createTestDatabase, type TestDatabase } from "../support/db.ts";
import { createSession } from "../support/session.ts";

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

  it("2回入れても、シードの記事は増えず、シードではない記事も消えない", async () => {
    expect(await seedDatabase(database.db)).toBeGreaterThan(10);
    const first = await readGlobalFeed();
    const { user } = await createSession(database);
    await createArticle(database.db, user.id, {
      title: "Not seed",
      description: "d",
      body: "b",
    });

    expect(await seedDatabase(database.db)).toBe(0);

    const second = await readGlobalFeed();
    expect(second.articlesCount).toBe(first.articlesCount + 1);
  });

  it("シードのユーザーで先にログインしていても、記事を入れる", async () => {
    await database.db.transaction((tx) => signInUser(tx, seedUsers[0]));

    await seedDatabase(database.db);

    expect((await readGlobalFeed()).articlesCount).toBeGreaterThan(10);
  });

  it("途中までしか入っていなくても、もう一度流すと足りない記事を入れる", async () => {
    await seedDatabase(database.db);
    const full = await readGlobalFeed();
    const [last] = full.articles;
    await database.db.delete(articles).where(eq(articles.slug, last!.slug));

    expect(await seedDatabase(database.db)).toBe(1);

    expect((await readGlobalFeed()).articlesCount).toBe(full.articlesCount);
  });
});
