// マイグレーションで作ったスキーマの制約（一意、外部キーの削除の連鎖、CHECK）を、実際の PostgreSQL で確かめる。
// 制約の置き場所は docs/architecture/data-model.md#制約の置き場所
import type pg from "pg";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { migrateDatabase } from "../../src/shared/db/migrate.ts";
import {
  connect,
  createTestDatabase,
  type TestDatabase,
} from "../support/db.ts";

// PostgreSQL のエラーコード
const uniqueViolation = "23505";
const foreignKeyViolation = "23503";
const checkViolation = "23514";

let database: TestDatabase;
let client: pg.Client;

beforeEach(async () => {
  database = await createTestDatabase();
  await migrateDatabase(database.url);
  client = await connect(database.url);
});

afterEach(async () => {
  await client.end();
  await database.drop();
});

async function insertUser(name: string): Promise<number> {
  const { rows } = await client.query<{ id: string }>(
    "insert into users (idp_subject, username, email) values ($1, $2, $3) returning id",
    [`sub-${name}`, name, `${name}@example.com`],
  );
  return Number(rows[0]!.id);
}

async function insertArticle(authorId: number, slug: string): Promise<number> {
  const { rows } = await client.query<{ id: string }>(
    "insert into articles (slug, title, description, body, author_id) values ($1, 't', 'd', 'b', $2) returning id",
    [slug, authorId],
  );
  return Number(rows[0]!.id);
}

async function insertTag(name: string): Promise<number> {
  const { rows } = await client.query<{ id: string }>(
    "insert into tags (name) values ($1) returning id",
    [name],
  );
  return Number(rows[0]!.id);
}

async function insertSession(userId: number, idHash: string): Promise<void> {
  await client.query(
    "insert into sessions (id_hash, user_id, expires_at) values (decode($1, 'hex'), $2, now() + interval '7 days')",
    [idHash, userId],
  );
}

async function count(table: string): Promise<number> {
  const { rows } = await client.query<{ n: number }>(
    `select count(*)::int as n from ${table}`,
  );
  return rows[0]!.n;
}

async function errorCodeOf(promise: Promise<unknown>): Promise<unknown> {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(error, "制約違反で失敗するはずが、成功した").toBeDefined();
  return (error as { code?: unknown }).code;
}

describe("一意制約", () => {
  it("users の idp_subject は重複できない", async () => {
    await insertUser("alice");

    expect(
      await errorCodeOf(
        client.query(
          "insert into users (idp_subject, username, email) values ('sub-alice', 'other', 'other@example.com')",
        ),
      ),
    ).toBe(uniqueViolation);
  });

  it("users の username は重複できない（大文字と小文字は区別する）", async () => {
    await insertUser("alice");

    expect(
      await errorCodeOf(
        client.query(
          "insert into users (idp_subject, username, email) values ('sub-other', 'alice', 'other@example.com')",
        ),
      ),
    ).toBe(uniqueViolation);
    // 大文字と小文字の違いは別のユーザー名として扱う
    await expect(insertUser("Alice")).resolves.toBeTypeOf("number");
  });

  it("users の email は一意にしない（一意かどうかは IdP が保証する）", async () => {
    await client.query(
      "insert into users (idp_subject, username, email) values ('sub-1', 'u1', 'same@example.com'), ('sub-2', 'u2', 'same@example.com')",
    );

    expect(await count("users")).toBe(2);
  });

  it("articles の slug は重複できない", async () => {
    const author = await insertUser("alice");
    await insertArticle(author, "hello-abc123");

    expect(await errorCodeOf(insertArticle(author, "hello-abc123"))).toBe(
      uniqueViolation,
    );
  });

  it("tags の name は重複できない", async () => {
    await insertTag("dragons");

    expect(await errorCodeOf(insertTag("dragons"))).toBe(uniqueViolation);
  });

  it("sessions の id_hash は重複できない", async () => {
    const user = await insertUser("alice");
    await insertSession(user, "aa");

    expect(await errorCodeOf(insertSession(user, "aa"))).toBe(uniqueViolation);
  });

  it("login_attempts の id_hash は重複できない", async () => {
    const insert = () =>
      client.query(
        "insert into login_attempts (id_hash, state, nonce, code_verifier, expires_at) values (decode('aa', 'hex'), 's', 'n', 'v', now() + interval '10 minutes')",
      );
    await insert();

    expect(await errorCodeOf(insert())).toBe(uniqueViolation);
  });

  it("同じ組のフォロー、お気に入り、タグ付けは重複できない", async () => {
    const alice = await insertUser("alice");
    const bob = await insertUser("bob");
    const article = await insertArticle(bob, "a-1");
    const tag = await insertTag("dragons");

    const follow = () =>
      client.query(
        "insert into follows (follower_id, followee_id) values ($1, $2)",
        [alice, bob],
      );
    const favorite = () =>
      client.query(
        "insert into favorites (user_id, article_id) values ($1, $2)",
        [alice, article],
      );
    const tagging = (position: number) =>
      client.query(
        "insert into article_tags (article_id, tag_id, position) values ($1, $2, $3)",
        [article, tag, position],
      );
    await follow();
    await favorite();
    await tagging(0);

    expect(await errorCodeOf(follow())).toBe(uniqueViolation);
    expect(await errorCodeOf(favorite())).toBe(uniqueViolation);
    expect(await errorCodeOf(tagging(1))).toBe(uniqueViolation);
  });
});

describe("外部キーの削除の連鎖", () => {
  it("ユーザーを消すと、そのユーザーのセッション、フォロー（する側とされる側）、記事、コメント、お気に入りが消える", async () => {
    const alice = await insertUser("alice");
    const bob = await insertUser("bob");
    const carol = await insertUser("carol");
    const aliceArticle = await insertArticle(alice, "alice-1");
    const bobArticle = await insertArticle(bob, "bob-1");

    await insertSession(alice, "a1");
    await insertSession(bob, "b1");
    await client.query(
      "insert into follows (follower_id, followee_id) values ($1, $2), ($2, $1), ($2, $3)",
      [alice, bob, carol],
    );
    await client.query(
      "insert into favorites (user_id, article_id) values ($1, $2), ($3, $4)",
      [alice, bobArticle, carol, bobArticle],
    );
    await client.query(
      "insert into comments (article_id, author_id, body) values ($1, $2, 'by alice'), ($1, $3, 'by bob')",
      [bobArticle, alice, bob],
    );
    // alice の記事への、ほかの人のコメントとお気に入り
    await client.query(
      "insert into comments (article_id, author_id, body) values ($1, $2, 'on alice')",
      [aliceArticle, bob],
    );
    await client.query(
      "insert into favorites (user_id, article_id) values ($1, $2)",
      [bob, aliceArticle],
    );

    await client.query("delete from users where id = $1", [alice]);

    const { rows: sessions } = await client.query<{ user_id: string }>(
      "select user_id from sessions",
    );
    expect(sessions.map((r) => Number(r.user_id))).toEqual([bob]);

    const { rows: follows } = await client.query<{
      follower_id: string;
      followee_id: string;
    }>("select follower_id, followee_id from follows");
    expect(
      follows.map((r) => [Number(r.follower_id), Number(r.followee_id)]),
    ).toEqual([[bob, carol]]);

    const { rows: articles } = await client.query<{ id: string }>(
      "select id from articles",
    );
    expect(articles.map((r) => Number(r.id))).toEqual([bobArticle]);

    const { rows: comments } = await client.query<{ body: string }>(
      "select body from comments",
    );
    expect(comments.map((r) => r.body)).toEqual(["by bob"]);

    const { rows: favorites } = await client.query<{
      user_id: string;
      article_id: string;
    }>("select user_id, article_id from favorites");
    expect(
      favorites.map((r) => [Number(r.user_id), Number(r.article_id)]),
    ).toEqual([[carol, bobArticle]]);
  });

  it("記事を消すと、その記事のコメント、お気に入り、タグ付けが消え、タグそのものは残る", async () => {
    const alice = await insertUser("alice");
    const target = await insertArticle(alice, "target");
    const other = await insertArticle(alice, "other");
    const tag = await insertTag("dragons");

    for (const article of [target, other]) {
      await client.query(
        "insert into comments (article_id, author_id, body) values ($1, $2, 'c')",
        [article, alice],
      );
      await client.query(
        "insert into favorites (user_id, article_id) values ($1, $2)",
        [alice, article],
      );
      await client.query(
        "insert into article_tags (article_id, tag_id, position) values ($1, $2, 0)",
        [article, tag],
      );
    }

    await client.query("delete from articles where id = $1", [target]);

    for (const table of ["comments", "favorites", "article_tags"]) {
      const { rows } = await client.query<{ article_id: string }>(
        `select article_id from ${table}`,
      );
      expect(
        rows.map((r) => Number(r.article_id)),
        table,
      ).toEqual([other]);
    }
    expect(await count("tags")).toBe(1);
  });

  it("記事に付いているタグは消せない（タグの削除は記事に連鎖しない）", async () => {
    const alice = await insertUser("alice");
    const article = await insertArticle(alice, "a-1");
    const tag = await insertTag("dragons");
    await client.query(
      "insert into article_tags (article_id, tag_id, position) values ($1, $2, 0)",
      [article, tag],
    );

    expect(
      await errorCodeOf(client.query("delete from tags where id = $1", [tag])),
    ).toBe(foreignKeyViolation);
    expect(await count("article_tags")).toBe(1);
  });

  it.each([
    {
      name: "存在しないユーザーのセッション",
      sql: "insert into sessions (id_hash, user_id, expires_at) values (decode('aa', 'hex'), 999, now())",
    },
    {
      name: "存在しないユーザーの記事",
      sql: "insert into articles (slug, title, description, body, author_id) values ('s', 't', 'd', 'b', 999)",
    },
    {
      name: "存在しないユーザーのフォロー",
      sql: "insert into follows (follower_id, followee_id) values (999, 998)",
    },
    {
      name: "存在しない記事へのコメント",
      sql: "insert into comments (article_id, author_id, body) values (999, 999, 'c')",
    },
    {
      name: "存在しない記事へのお気に入り",
      sql: "insert into favorites (user_id, article_id) values (999, 999)",
    },
    {
      name: "存在しない記事とタグのタグ付け",
      sql: "insert into article_tags (article_id, tag_id, position) values (999, 999, 0)",
    },
  ])("$name は作れない", async ({ sql }) => {
    expect(await errorCodeOf(client.query(sql))).toBe(foreignKeyViolation);
  });
});

describe("自分自身のフォロー", () => {
  it("follower_id と followee_id が同じ行は作れない", async () => {
    const alice = await insertUser("alice");

    expect(
      await errorCodeOf(
        client.query(
          "insert into follows (follower_id, followee_id) values ($1, $1)",
          [alice],
        ),
      ),
    ).toBe(checkViolation);
  });

  it("ほかのユーザーはフォローできる", async () => {
    const alice = await insertUser("alice");
    const bob = await insertUser("bob");

    await client.query(
      "insert into follows (follower_id, followee_id) values ($1, $2)",
      [alice, bob],
    );

    expect(await count("follows")).toBe(1);
  });
});

describe("既定値", () => {
  it("作成日時と更新日時は、指定しなければ現在時刻が入る", async () => {
    const alice = await insertUser("alice");
    const article = await insertArticle(alice, "a-1");

    const { rows } = await client.query<{ fresh: boolean }>(
      `select bool_and(abs(extract(epoch from (now() - t))) < 60) as fresh from (
         select created_at as t from users union all select updated_at from users
         union all select created_at from articles where id = $1 union all select updated_at from articles where id = $1
       ) s`,
      [article],
    );
    expect(rows).toEqual([{ fresh: true }]);
  });
});

describe("列の定義", () => {
  // 挿入のテストは値を入れるので、NULL を許す列や既定値を足しても気づけない。定義そのものを確かめる
  it("NULL を許す列は users.bio だけ", async () => {
    const { rows } = await client.query<{ col: string }>(
      `select table_name || '.' || column_name as col from information_schema.columns
       where table_schema = 'public' and is_nullable = 'YES' order by 1`,
    );
    expect(rows.map((r) => r.col)).toEqual(["users.bio"]);
  });

  it("既定値を持つ列は、作成日時、更新日時、セッションの最終利用日時だけ（期限には既定値を持たせない）", async () => {
    const { rows } = await client.query<{ col: string; def: string }>(
      `select table_name || '.' || column_name as col, column_default as def
       from information_schema.columns
       where table_schema = 'public' and column_default is not null order by 1`,
    );
    expect(rows).toEqual(
      [
        "articles.created_at",
        "articles.updated_at",
        "comments.created_at",
        "comments.updated_at",
        "favorites.created_at",
        "follows.created_at",
        "sessions.created_at",
        "sessions.last_seen_at",
        "users.created_at",
        "users.updated_at",
      ].map((col) => ({ col, def: "now()" })),
    );
  });

  it("comments.id は integer（OpenAPI の Comment.id に合わせる）", async () => {
    const { rows } = await client.query<{ type: string }>(
      `select data_type as type from information_schema.columns
       where table_schema = 'public' and table_name = 'comments' and column_name = 'id'`,
    );
    expect(rows).toEqual([{ type: "integer" }]);
  });
});

describe("一覧の並びの索引", () => {
  // 降順の索引の NULLS の向きが ORDER BY ... DESC の既定と食い違うと、索引で並べ替えを省けない
  it.each([
    {
      name: "記事の一覧（created_at DESC, id DESC）",
      sql: "select id from articles order by created_at desc, id desc limit 20",
      index: "articles_created_at_id_idx",
    },
    {
      name: "著者の記事（author_id, created_at DESC）",
      sql: "select id from articles where author_id = 1 order by created_at desc limit 20",
      index: "articles_author_id_created_at_idx",
    },
    {
      name: "記事のコメント（article_id, created_at DESC）",
      sql: "select id from comments where article_id = 1 order by created_at desc",
      index: "comments_article_id_created_at_idx",
    },
  ])("$name は、並べ替えをせずに索引で並べられる", async ({ sql, index }) => {
    // 行がなくても索引を選ばせるため、ほかの手段を使わせない
    await client.query("set enable_seqscan = off");
    await client.query("set enable_sort = off");
    await client.query("set enable_bitmapscan = off");

    const { rows } = await client.query<{ "QUERY PLAN": string }>(
      `explain ${sql}`,
    );
    const plan = rows.map((r) => r["QUERY PLAN"]).join("\n");

    expect(plan).toMatch(new RegExp(`Index (Only )?Scan using ${index} `));
    expect(plan).not.toMatch(/Sort/);
  });
});
