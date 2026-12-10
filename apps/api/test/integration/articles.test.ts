import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../../src/db/client.ts";
import { migrateDatabase } from "../../src/db/migrate.ts";
import { articles, articleTags, tags } from "../../src/db/schema.ts";
import { createArticle } from "../../src/modules/articles/transaction-scripts/create-article.ts";
import { updateArticle } from "../../src/modules/articles/transaction-scripts/update-article.ts";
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

const input = { title: "T", description: "d", body: "b" };

describe("記事のタグの付け替え", () => {
  it("同じ新しいタグを付けた記事を同時に作っても、どちらも成功してタグの行は1つになる", async () => {
    const { user } = await createSession(database);

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        createArticle(database.db, user.id, { ...input, tagList: ["fresh"] }),
      ),
    );

    expect(results.map((article) => article.tagList)).toEqual(
      Array.from({ length: 5 }, () => ["fresh"]),
    );
    expect(await database.db.select({ name: tags.name }).from(tags)).toEqual([
      { name: "fresh" },
    ]);
  });

  it("同じ記事のタグを同時に置き換えても、どちらか一方のタグだけが残る", async () => {
    const { user } = await createSession(database);
    const { slug } = await createArticle(database.db, user.id, {
      ...input,
      tagList: ["old"],
    });

    await Promise.all([
      updateArticle(database.db, user.id, slug, { tagList: ["a", "b"] }),
      updateArticle(database.db, user.id, slug, { tagList: ["c", "d"] }),
    ]);

    const names = (
      await database.db
        .select({ name: tags.name, position: articleTags.position })
        .from(articleTags)
        .innerJoin(tags, eq(tags.id, articleTags.tagId))
    )
      .sort((x, y) => x.position - y.position)
      .map((row) => row.name);
    expect([
      ["a", "b"],
      ["c", "d"],
    ]).toContainEqual(names);
  });
});

// PostgreSQL の text は NUL 文字を受け付けないので、記事の行を書いたあと、タグの行を書くところで失敗する
const unstorableTag = "bad\u0000tag";

describe("タグの付け替えが途中で失敗したとき", () => {
  it("記事の作成は、記事の行も残さない", async () => {
    const { user } = await createSession(database);

    await expect(
      createArticle(database.db, user.id, {
        ...input,
        tagList: [unstorableTag],
      }),
    ).rejects.toThrow();

    expect(await database.db.select().from(articles)).toEqual([]);
  });

  it("記事の更新は、記事の項目も変えない", async () => {
    const { user } = await createSession(database);
    const created = await createArticle(database.db, user.id, {
      ...input,
      tagList: ["kept"],
    });

    await expect(
      updateArticle(database.db, user.id, created.slug, {
        description: "changed",
        tagList: [unstorableTag],
      }),
    ).rejects.toThrow();

    const [row] = await database.db
      .select({ description: articles.description })
      .from(articles)
      .where(eq(articles.slug, created.slug));
    expect(row).toEqual({ description: "d" });
    expect(await database.db.select().from(articleTags)).toHaveLength(1);
  });
});
