// DB を使うテストの土台を確かめる仮のテスト。スキーマができたら（マイグレーション）、実際の結合テストに置き換える。
import { afterEach, describe, expect, it } from "vitest";
import {
  connect,
  createTestDatabase,
  type TestDatabase,
} from "../support/db.ts";

const created: TestDatabase[] = [];

async function newDatabase(): Promise<TestDatabase> {
  const db = await createTestDatabase();
  created.push(db);
  return db;
}

afterEach(async () => {
  await Promise.all(created.splice(0).map((db) => db.drop()));
});

describe("DB への接続", () => {
  it("Compose の PostgreSQL に接続して問い合わせられる", async () => {
    const client = await connect();
    try {
      const { rows } = await client.query<{ answer: number; version: string }>(
        "select 1 + 1 as answer, current_setting('server_version') as version",
      );
      expect(rows).toEqual([
        { answer: 2, version: expect.stringMatching(/^17\./) },
      ]);
    } finally {
      await client.end();
    }
  });

  it("接続できないときは、Compose を起動するように伝えるメッセージで落ちる", async () => {
    // 何も待ち受けていないポート
    const url = "postgres://conduit:conduit@127.0.0.1:1/conduit";

    await expect(connect(url)).rejects.toThrow(/just up/);
  });
});

describe("テストごとのデータベース", () => {
  it("作るたびに別のデータベースになり、片方に作ったテーブルはもう片方から見えない", async () => {
    const a = await newDatabase();
    const b = await newDatabase();
    expect(a.url).not.toBe(b.url);

    const clientA = await connect(a.url);
    const clientB = await connect(b.url);
    try {
      await clientA.query("create table probe (id int)");
      await clientA.query("insert into probe values (1)");

      const { rows } = await clientB.query(
        "select count(*)::int as n from information_schema.tables where table_name = 'probe'",
      );
      expect(rows).toEqual([{ n: 0 }]);
    } finally {
      await clientA.end();
      await clientB.end();
    }
  });

  it("drop すると、データベースが消える", async () => {
    const db = await createTestDatabase();
    const name = new URL(db.url).pathname.slice(1);

    await db.drop();

    const client = await connect();
    try {
      const { rows } = await client.query(
        "select count(*)::int as n from pg_database where datname = $1",
        [name],
      );
      expect(rows).toEqual([{ n: 0 }]);
    } finally {
      await client.end();
    }
  });
});
