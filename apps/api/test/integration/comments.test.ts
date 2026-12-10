import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { articles, comments } from "../../src/db/schema.ts";
import { createArticle } from "../../src/modules/articles/transaction-scripts/create-article.ts";
import { deleteArticle } from "../../src/modules/articles/transaction-scripts/delete-article.ts";
import { addComment } from "../../src/modules/comments/transaction-scripts/add-comment.ts";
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

async function commentRows() {
  return database.db
    .select({ articleId: comments.articleId, body: comments.body })
    .from(comments);
}

/** alice と、alice が書いた記事を作る。 */
async function setUp(title = "Comment Article") {
  const { user: alice } = await createSession(database, { username: "alice" });
  const article = await createArticle(database.db, alice.id, {
    title,
    description: "For comments",
    body: "Article body",
  });
  return { alice, slug: article.slug };
}

describe("記事を削除したとき", () => {
  it("その記事のコメントも消え、ほかの記事のコメントは残る", async () => {
    const { alice, slug } = await setUp("Target");
    const other = await createArticle(database.db, alice.id, {
      title: "Other",
      description: "For comments",
      body: "Article body",
    });
    const { user: bob } = await createSession(database, { username: "bob" });
    await addComment(database.db, alice.id, slug, "By alice");
    await addComment(database.db, bob.id, slug, "By bob");
    await addComment(database.db, alice.id, other.slug, "On other");
    expect(await commentRows()).toHaveLength(3);

    await deleteArticle(database.db, alice.id, slug);

    const [otherRow] = await database.db
      .select({ id: articles.id })
      .from(articles)
      .where(eq(articles.slug, other.slug));
    expect(await commentRows()).toEqual([
      { articleId: otherRow!.id, body: "On other" },
    ]);
  });
});

describe("addComment と記事の削除が重なったとき", () => {
  it("記事の削除が先にコミットされたら、500 でなく 404 にする", async () => {
    const { alice, slug } = await setUp();
    const [article] = await database.db
      .select({ id: articles.id })
      .from(articles)
      .where(eq(articles.slug, slug));
    // 記事を消すトランザクションを開いたまま、コメントの投稿を走らせる
    const deleting = await connect(testDatabase.url);
    try {
      await deleting.query("begin");
      await deleting.query("delete from articles where id = $1", [article!.id]);

      const adding = addComment(database.db, alice.id, slug, "Late").then(
        () => null,
        (error: unknown) => error,
      );
      await waitForLockWait();
      await deleting.query("commit");

      expect(await adding).toBeInstanceOf(NotFoundError);
      expect(await commentRows()).toEqual([]);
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
