import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { articles, favorites } from "../../src/db/schema.ts";
import { createArticle } from "../../src/modules/articles/transaction-scripts/create-article.ts";
import { favoriteArticle } from "../../src/modules/articles/transaction-scripts/favorite-article.ts";
import { unfavoriteArticle } from "../../src/modules/articles/transaction-scripts/unfavorite-article.ts";
import { NotFoundError } from "../../src/shared/errors.ts";
import {
  connect,
  createTestDatabase,
  type TestDatabase,
} from "../support/db.ts";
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

async function favoriteRows() {
  return database.db
    .select({ userId: favorites.userId, articleId: favorites.articleId })
    .from(favorites);
}

/** alice と、alice が書いた記事を作る。 */
async function setUp() {
  const { user: alice } = await createSession(database, { username: "alice" });
  const article = await createArticle(database.db, alice.id, {
    title: "Favorite Article",
    description: "For favorites",
    body: "Article body",
  });
  return { alice, slug: article.slug };
}

describe("favoriteArticle と unfavoriteArticle", () => {
  it("2回続けてお気に入りにしても、1回と同じ結果になる", async () => {
    const { alice, slug } = await setUp();

    const first = await favoriteArticle(database.db, alice.id, slug);
    const second = await favoriteArticle(database.db, alice.id, slug);

    expect(second).toEqual(first);
    expect(second).toMatchObject({ favorited: true, favoritesCount: 1 });
    expect(await favoriteRows()).toEqual([
      { userId: alice.id, articleId: expect.any(Number) },
    ]);
  });

  it("同時に2回お気に入りにしても、どちらも成功して行は1つになる", async () => {
    const { alice, slug } = await setUp();

    const results = await Promise.all([
      favoriteArticle(database.db, alice.id, slug),
      favoriteArticle(database.db, alice.id, slug),
    ]);

    expect(results.map((article) => article.favorited)).toEqual([true, true]);
    expect(await favoriteRows()).toHaveLength(1);
  });

  it("2回続けて解除しても、1回と同じ結果になる", async () => {
    const { alice, slug } = await setUp();
    await favoriteArticle(database.db, alice.id, slug);

    const first = await unfavoriteArticle(database.db, alice.id, slug);
    const second = await unfavoriteArticle(database.db, alice.id, slug);

    expect(second).toEqual(first);
    expect(second).toMatchObject({ favorited: false, favoritesCount: 0 });
    expect(await favoriteRows()).toEqual([]);
  });
});

describe("favoriteArticle と記事の削除が重なったとき", () => {
  it("記事の削除が先にコミットされたら、500 でなく 404 にする", async () => {
    const { alice, slug } = await setUp();
    const [article] = await database.db
      .select({ id: articles.id })
      .from(articles)
      .where(eq(articles.slug, slug));
    // 記事を消すトランザクションを開いたまま、お気に入りの登録を走らせる
    const deleting = await connect(testDatabase.url);
    try {
      await deleting.query("begin");
      await deleting.query("delete from articles where id = $1", [article!.id]);

      const favoriting = favoriteArticle(database.db, alice.id, slug).then(
        () => null,
        (error: unknown) => error,
      );
      await waitForLockWait();
      await deleting.query("commit");

      expect(await favoriting).toBeInstanceOf(NotFoundError);
      expect(await favoriteRows()).toEqual([]);
    } finally {
      await deleting.end();
    }
  });
});

/** このデータベースで、ほかの接続のロックを待っている問い合わせが出るまで待つ。 */
async function waitForLockWait() {
  for (let i = 0; i < 100; i++) {
    const { rows } = await database.db.execute<{ waiting: number }>(
      sql`select count(*)::int as waiting from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
    );
    if (rows[0]!.waiting > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error("ロックを待つ問い合わせが出なかった");
}
